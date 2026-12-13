import { PurchaseOrder, PurchaseRequisition } from '../models/PurchaseOrder.js';
import { Supplier, SupplierPayment } from '../models/Supplier.js';
import { Ingredient } from '../models/Ingredient.js';
import { Expense } from '../models/Expense.js';
import { withTransaction } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';
import { nextSequence } from '../utils/sequences.js';
import { roundMoney, roundQty } from '../utils/validators.js';
import { adjustIngredientStock } from './inventoryService.js';
import { recalculateFoodCostsForIngredient } from './recipeService.js';
import { recordAuditLog } from './auditService.js';

export async function createPurchaseRequisition(data, actor) {
  const requisitionNumber = await nextSequence('requisition', 'PRQ', 1000);
  const items = [];
  for (const line of data.items) {
    const ing = await Ingredient.findById(line.ingredientId).lean();
    if (!ing) throw new AppError('Ingredient not found in requisition.', 404);
    const qty = Number(line.quantity);
    const unitPrice = Number(line.unitPrice ?? ing.purchasePrice);
    items.push({
      ingredientId: ing._id,
      ingredientName: ing.name,
      unit: ing.unit,
      quantity: qty,
      unitPrice,
      totalPrice: roundMoney(qty * unitPrice),
    });
  }

  const reqDoc = await PurchaseRequisition.create({
    requisitionNumber,
    requestedBy: actor._id || actor.id,
    department: data.department || 'Kitchen',
    items,
    neededBy: data.neededBy || null,
    notes: data.notes || '',
  });

  await recordAuditLog({
    actor,
    module: 'Purchases',
    action: 'Created purchase requisition',
    entityType: 'PurchaseRequisition',
    entityId: reqDoc._id,
    details: `${reqDoc.requisitionNumber} (${items.length} item(s))`,
  });

  return reqDoc;
}

export async function createPurchaseOrder(data, actor) {
  return withTransaction(async (session) => {
    const supplier = await Supplier.findById(data.supplierId).session(session);
    if (!supplier) throw new AppError('Supplier not found.', 404);

    const poNumber = await nextSequence('purchase_order', 'PO', 1000, session);
    const items = [];
    let subtotal = 0;

    for (const line of data.items) {
      const ing = await Ingredient.findById(line.ingredientId).session(session);
      if (!ing) throw new AppError(`Ingredient not found (${line.ingredientId}).`, 404);
      const qty = Number(line.quantity);
      const unitPrice = Number(line.unitPrice ?? ing.purchasePrice);
      const totalPrice = roundMoney(qty * unitPrice);
      subtotal = roundMoney(subtotal + totalPrice);

      items.push({
        ingredientId: ing._id,
        ingredientName: ing.name,
        unit: ing.unit,
        quantity: qty,
        receivedQuantity: 0,
        returnedQuantity: 0,
        unitPrice,
        totalPrice,
      });
    }

    const taxAmount = roundMoney(data.taxAmount || 0);
    const discountAmount = roundMoney(data.discountAmount || 0);
    const totalAmount = roundMoney(Math.max(0, subtotal + taxAmount - discountAmount));

    const [po] = await PurchaseOrder.create(
      [
        {
          poNumber,
          requisitionId: data.requisitionId || null,
          supplierId: supplier._id,
          items,
          subtotal,
          taxAmount,
          discountAmount,
          totalAmount,
          paidAmount: 0,
          dueAmount: totalAmount,
          status: data.autoApprove ? 'Approved' : 'Pending Approval',
          approvedBy: data.autoApprove ? actor._id || actor.id : null,
          expectedDate: data.expectedDate || null,
          notes: data.notes || '',
          createdBy: actor._id || actor.id,
        },
      ],
      { session }
    );

    if (data.requisitionId) {
      await PurchaseRequisition.findByIdAndUpdate(
        data.requisitionId,
        { $set: { status: 'Converted' } },
        { session }
      );
    }

    await recordAuditLog({
      actor,
      module: 'Purchases',
      action: 'Created purchase order',
      entityType: 'PurchaseOrder',
      entityId: po._id,
      details: `${po.poNumber} for ${supplier.name} — ৳${po.totalAmount.toFixed(2)}`,
      newValue: { poNumber: po.poNumber, totalAmount: po.totalAmount, status: po.status },
      session,
    });

    return po;
  });
}

export async function approvePurchaseOrder(poId, actor) {
  const po = await PurchaseOrder.findById(poId);
  if (!po) throw new AppError('Purchase order not found.', 404);
  if (po.status !== 'Pending Approval' && po.status !== 'Draft') {
    throw new AppError(`Cannot approve PO in ${po.status} status.`, 409);
  }
  const prev = po.status;
  po.status = 'Approved';
  po.approvedBy = actor._id || actor.id;
  await po.save();

  await recordAuditLog({
    actor,
    module: 'Purchases',
    action: 'Approved purchase order',
    entityType: 'PurchaseOrder',
    entityId: po._id,
    details: `${po.poNumber} approved`,
    previousValue: { status: prev },
    newValue: { status: 'Approved' },
  });

  return po;
}

/**
 * Atomically receives stock for a Purchase Order.
 * Prevents duplicate stock additions using idempotency key + remaining receivable guard.
 */
export async function receivePurchaseOrder(poId, { items: receivedLines, idempotencyKey, invoiceNumber, actor }) {
  return withTransaction(async (session) => {
    const po = await PurchaseOrder.findById(poId).session(session);
    if (!po) throw new AppError('Purchase order not found.', 404);

    if (po.status === 'Received') {
      throw new AppError(
        `Purchase order ${po.poNumber} has already been fully received.`,
        409,
        'DUPLICATE_RECEIVE'
      );
    }
    if (!['Approved', 'Partially Received'].includes(po.status)) {
      throw new AppError(
        `Purchase order must be Approved before receiving stock (current: ${po.status}).`,
        409
      );
    }

    if (idempotencyKey && po.receiveIdempotencyKeys.includes(idempotencyKey)) {
      return { po, duplicatePrevented: true };
    }

    const lineMap = new Map();
    if (Array.isArray(receivedLines) && receivedLines.length > 0) {
      for (const line of receivedLines) {
        lineMap.set(String(line.ingredientId), Number(line.quantity));
      }
    }

    let receivedValueThisBatch = 0;
    let anyReceived = false;

    for (const item of po.items) {
      const remaining = roundQty(item.quantity - item.receivedQuantity);
      if (remaining <= 0) continue;

      const requestedQty = lineMap.size > 0
        ? lineMap.get(String(item.ingredientId)) ?? 0
        : remaining;

      if (requestedQty <= 0) continue;
      if (requestedQty > remaining) {
        throw new AppError(
          `Cannot receive ${requestedQty} ${item.unit} of ${item.ingredientName}; only ${remaining} ${item.unit} remaining.`,
          400
        );
      }

      const qtyToReceive = roundQty(requestedQty);
      item.receivedQuantity = roundQty(item.receivedQuantity + qtyToReceive);
      anyReceived = true;
      receivedValueThisBatch = roundMoney(
        receivedValueThisBatch + qtyToReceive * item.unitPrice
      );

      await adjustIngredientStock({
        ingredientId: item.ingredientId,
        deltaInIngredientUnit: qtyToReceive,
        type: 'purchase_receive',
        unitCost: item.unitPrice,
        reason: `Received via ${po.poNumber}`,
        referenceType: 'PurchaseOrder',
        referenceId: po._id,
        actor,
        allowNegative: true,
        session,
      });

      // Update ingredient purchase price & recalculate affected food item recipe costs
      const ing = await Ingredient.findById(item.ingredientId).session(session);
      if (ing && ing.purchasePrice !== item.unitPrice) {
        ing.purchasePrice = item.unitPrice;
        await ing.save({ session });
        await recalculateFoodCostsForIngredient(ing._id, session);
      }
    }

    if (!anyReceived) {
      throw new AppError('No receivable quantities remained on this purchase order.', 409);
    }

    const allReceived = po.items.every(
      (item) => roundQty(item.quantity - item.receivedQuantity) <= 0
    );
    po.status = allReceived ? 'Received' : 'Partially Received';
    po.receivedAt = new Date();
    po.receivedBy = actor._id || actor.id;
    if (invoiceNumber) {
      po.invoiceNumber = invoiceNumber;
    } else if (!po.invoiceNumber) {
      po.invoiceNumber = await nextSequence('purchase_invoice', 'PINV', 1000, session);
    }
    if (idempotencyKey) {
      po.receiveIdempotencyKeys.push(idempotencyKey);
    }

    await po.save({ session });

    // Update supplier ledger balance for the received goods
    await Supplier.findByIdAndUpdate(
      po.supplierId,
      {
        $inc: {
          totalPurchased: receivedValueThisBatch,
          outstandingBalance: receivedValueThisBatch,
          totalDeliveries: 1,
          onTimeDeliveries:
            !po.expectedDate || new Date() <= new Date(po.expectedDate) ? 1 : 0,
        },
      },
      { session }
    );

    await recordAuditLog({
      actor,
      module: 'Purchases',
      action: 'Received purchase stock',
      entityType: 'PurchaseOrder',
      entityId: po._id,
      details: `${po.poNumber} (${po.status}) — Invoice ${po.invoiceNumber}, Value ৳${receivedValueThisBatch.toFixed(2)}`,
      newValue: { status: po.status, invoiceNumber: po.invoiceNumber },
      session,
    });

    return { po, duplicatePrevented: false };
  });
}

export async function returnPurchaseItems(poId, { items: returnLines, reason, actor }) {
  return withTransaction(async (session) => {
    const po = await PurchaseOrder.findById(poId).session(session);
    if (!po) throw new AppError('Purchase order not found.', 404);
    if (!['Received', 'Partially Received'].includes(po.status)) {
      throw new AppError('Only received purchase orders can process returns.', 409);
    }

    let returnValue = 0;
    for (const line of returnLines) {
      const poItem = po.items.find(
        (i) => String(i.ingredientId) === String(line.ingredientId)
      );
      if (!poItem) throw new AppError('Ingredient not part of this purchase order.', 404);

      const maxReturnable = roundQty(poItem.receivedQuantity - poItem.returnedQuantity);
      const qty = roundQty(Number(line.quantity) || 0);
      if (qty <= 0 || qty > maxReturnable) {
        throw new AppError(
          `Invalid return quantity for ${poItem.ingredientName} (max ${maxReturnable}).`,
          400
        );
      }

      poItem.returnedQuantity = roundQty(poItem.returnedQuantity + qty);
      returnValue = roundMoney(returnValue + qty * poItem.unitPrice);

      await adjustIngredientStock({
        ingredientId: poItem.ingredientId,
        deltaInIngredientUnit: -qty,
        type: 'purchase_return',
        unitCost: poItem.unitPrice,
        reason: reason || `Purchase return on ${po.poNumber}`,
        referenceType: 'PurchaseOrder',
        referenceId: po._id,
        actor,
        allowNegative: false,
        session,
      });
    }

    po.totalAmount = roundMoney(Math.max(0, po.totalAmount - returnValue));
    po.dueAmount = roundMoney(Math.max(0, po.totalAmount - po.paidAmount));
    if (po.items.every((i) => i.returnedQuantity >= i.receivedQuantity)) {
      po.status = 'Returned';
    }
    if (po.dueAmount === 0 && po.paidAmount > 0) {
      po.paymentStatus = 'Paid';
    }
    await po.save({ session });

    await Supplier.findByIdAndUpdate(
      po.supplierId,
      {
        $inc: {
          totalPurchased: -returnValue,
          outstandingBalance: -returnValue,
        },
      },
      { session }
    );

    await recordAuditLog({
      actor,
      module: 'Purchases',
      action: 'Returned purchase items',
      entityType: 'PurchaseOrder',
      entityId: po._id,
      details: `${po.poNumber}: Returned ৳${returnValue.toFixed(2)} (${reason || 'No reason'})`,
      session,
    });

    return po;
  });
}

export async function recordSupplierPayment({
  supplierId,
  purchaseOrderId = null,
  amount,
  paymentMethod = 'bank',
  reference = '',
  notes = '',
  actor,
}) {
  return withTransaction(async (session) => {
    const supplier = await Supplier.findById(supplierId).session(session);
    if (!supplier) throw new AppError('Supplier not found.', 404);

    const payAmount = roundMoney(Number(amount) || 0);
    if (payAmount <= 0) throw new AppError('Payment amount must be positive.', 400);

    let po = null;
    if (purchaseOrderId) {
      po = await PurchaseOrder.findById(purchaseOrderId).session(session);
      if (!po) throw new AppError('Purchase order not found.', 404);
      if (payAmount > roundMoney(po.dueAmount + 0.01)) {
        throw new AppError(
          `Payment exceeds PO due balance (৳${po.dueAmount.toFixed(2)}).`,
          400
        );
      }
      po.paidAmount = roundMoney(po.paidAmount + payAmount);
      po.dueAmount = roundMoney(Math.max(0, po.totalAmount - po.paidAmount));
      po.paymentStatus = po.dueAmount <= 0 ? 'Paid' : 'Partial';
      await po.save({ session });
    } else if (payAmount > roundMoney(supplier.outstandingBalance + 0.01)) {
      throw new AppError(
        `Payment exceeds supplier outstanding balance (৳${supplier.outstandingBalance.toFixed(2)}).`,
        400
      );
    }

    // Record cash outflow entry in Expense ledger marked isOperatingExpense: false
    // so cash flow tracks the payment without double-counting COGS!
    const expenseNumber = await nextSequence('expense', 'EXP', 1000, session);
    const [expense] = await Expense.create(
      [
        {
          expenseNumber,
          category: 'Food and ingredients',
          description: `Supplier payment to ${supplier.name}${po ? ` (${po.poNumber})` : ''}`,
          amount: payAmount,
          date: new Date(),
          paymentMethod,
          vendorOrRecipient: supplier.name,
          approvalStatus: 'Approved',
          paymentStatus: 'Paid',
          paidAt: new Date(),
          sourceType: 'supplier_payment',
          sourceRefId: po ? String(po._id) : String(supplier._id),
          isOperatingExpense: false,
          createdBy: actor?._id || actor?.id || null,
          approvedBy: actor?._id || actor?.id || null,
        },
      ],
      { session }
    );

    const paymentNumber = await nextSequence('supplier_payment', 'SPY', 1000, session);
    const [payment] = await SupplierPayment.create(
      [
        {
          paymentNumber,
          supplierId: supplier._id,
          purchaseOrderId: po?._id || null,
          amount: payAmount,
          paymentMethod,
          reference,
          notes,
          expenseId: expense._id,
          paidBy: actor?._id || actor?.id || null,
        },
      ],
      { session }
    );

    supplier.totalPaid = roundMoney(supplier.totalPaid + payAmount);
    supplier.outstandingBalance = roundMoney(
      Math.max(0, supplier.outstandingBalance - payAmount)
    );
    await supplier.save({ session });

    await recordAuditLog({
      actor,
      module: 'Suppliers',
      action: 'Recorded supplier payment',
      entityType: 'SupplierPayment',
      entityId: payment._id,
      details: `Paid ৳${payAmount.toFixed(2)} to ${supplier.name} via ${paymentMethod}`,
      session,
    });

    return { payment, supplier, po };
  });
}
