import { Order, PaymentTransaction } from '../models/Order.js';
import { Table } from '../models/Table.js';
import { FoodItem } from '../models/FoodItem.js';
import { Customer } from '../models/Customer.js';
import { withTransaction } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';
import { nextSequence } from '../utils/sequences.js';
import { roundMoney } from '../utils/validators.js';
import { getOrCreateSettings } from './settingsService.js';
import { deductInventoryForOrder, reverseInventoryForOrder } from './inventoryService.js';
import { recordAuditLog } from './auditService.js';

async function buildOrderItemsAndTotals(rawItems, settings, {
  discountType = 'None',
  discountValue = 0,
  loyaltyPointsToRedeem = 0,
  customer = null,
} = {}, session = null) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new AppError('Order must contain at least one item.', 400);
  }

  const foodIds = [...new Set(rawItems.map((i) => String(i.foodId)))];
  const foods = await FoodItem.find({ _id: { $in: foodIds }, isActive: true })
    .session(session)
    .lean();
  const foodMap = new Map(foods.map((f) => [String(f._id), f]));

  const builtItems = [];
  let subtotal = 0;
  let totalCostOfGoods = 0;

  for (const line of rawItems) {
    const food = foodMap.get(String(line.foodId));
    if (!food) {
      throw new AppError(`Menu item not found or inactive (${line.foodId}).`, 404);
    }
    if (!food.isAvailable) {
      throw new AppError(`${food.name} is currently unavailable.`, 400);
    }

    const qty = Math.max(1, Number(line.qty) || 1);
    let variantDelta = 0;
    let variantName = '';
    if (line.variantName) {
      const variant = (food.variants || []).find((v) => v.name === line.variantName);
      if (variant) {
        variantName = variant.name;
        variantDelta = Number(variant.priceDelta) || 0;
      }
    }

    const selectedAddOns = [];
    let addOnTotal = 0;
    if (Array.isArray(line.addOns)) {
      for (const reqAddOn of line.addOns) {
        const name = typeof reqAddOn === 'string' ? reqAddOn : reqAddOn?.name;
        const found = (food.addOns || []).find((a) => a.name === name);
        if (found) {
          selectedAddOns.push({ name: found.name, price: found.price });
          addOnTotal += Number(found.price) || 0;
        }
      }
    }

    const baseUnitPrice = roundMoney((food.price || 0) + variantDelta + addOnTotal);
    const discountedUnitPrice = roundMoney(
      Math.max(0, (food.discountedPrice ?? food.price ?? 0) + variantDelta + addOnTotal)
    );
    const lineTotal = roundMoney(discountedUnitPrice * qty);
    const unitCostSnapshot = roundMoney(food.productionCost || food.ingredientCost || 0);
    const totalCostSnapshot = roundMoney(unitCostSnapshot * qty);

    subtotal = roundMoney(subtotal + lineTotal);
    totalCostOfGoods = roundMoney(totalCostOfGoods + totalCostSnapshot);

    builtItems.push({
      foodId: food._id,
      name: food.name,
      variantName,
      addOns: selectedAddOns,
      modifiers: Array.isArray(line.modifiers) ? line.modifiers.map(String) : [],
      specialInstructions: String(line.specialInstructions || '').trim(),
      qty,
      unitPrice: baseUnitPrice,
      discountedUnitPrice,
      lineTotal,
      unitCostSnapshot,
      totalCostSnapshot,
      image: food.image || '',
    });
  }

  let discountAmount = 0;
  let loyaltyPointsRedeemed = 0;
  const numDiscountVal = Math.max(0, Number(discountValue) || 0);

  if (discountType === 'Percentage') {
    const pct = Math.min(100, numDiscountVal);
    discountAmount = roundMoney((subtotal * pct) / 100);
  } else if (discountType === 'Fixed') {
    discountAmount = roundMoney(Math.min(subtotal, numDiscountVal));
  } else if (discountType === 'Loyalty' && customer) {
    const maxRedeem = Math.min(customer.loyaltyPoints || 0, Math.max(0, Number(loyaltyPointsToRedeem) || 0));
    const bdtPerPoint = settings.loyaltyConfig?.bdtPerPointRedeem || 5;
    discountAmount = roundMoney(Math.min(subtotal, maxRedeem * bdtPerPoint));
    loyaltyPointsRedeemed = maxRedeem;
  }

  const afterDiscount = roundMoney(Math.max(0, subtotal - discountAmount));
  const vatRate = Number(settings.vatRate) || 0;
  const serviceChargeRate = Number(settings.serviceChargeRate) || 0;
  const serviceChargeAmount = roundMoney((afterDiscount * serviceChargeRate) / 100);

  let vatAmount;
  let totalAmount;
  if (settings.vatInclusive) {
    vatAmount = vatRate > 0 ? roundMoney((afterDiscount * vatRate) / (100 + vatRate)) : 0;
    totalAmount = roundMoney(afterDiscount + serviceChargeAmount);
  } else {
    vatAmount = roundMoney((afterDiscount * vatRate) / 100);
    totalAmount = roundMoney(afterDiscount + vatAmount + serviceChargeAmount);
  }

  return {
    items: builtItems,
    subtotal,
    discountType,
    discountValue: numDiscountVal,
    discountAmount,
    loyaltyPointsRedeemed,
    vatRate,
    vatAmount,
    serviceChargeRate,
    serviceChargeAmount,
    totalAmount,
    totalCostOfGoods,
  };
}

async function resolveOrCreateCustomer(data, session) {
  if (data.customerId) {
    return Customer.findById(data.customerId).session(session);
  }
  const phone = String(data.customerPhone || '').trim();
  if (!phone) return null;

  let customer = await Customer.findOne({ phone }).session(session);
  if (!customer && data.saveCustomer) {
    const customerCode = await nextSequence('customer', 'CUST', 100, session);
    const [created] = await Customer.create(
      [
        {
          customerCode,
          name: data.customerName?.trim() || 'Guest Customer',
          phone,
          address: data.deliveryAddress || '',
        },
      ],
      { session }
    );
    customer = created;
  }
  return customer;
}

async function applyPaymentsInSession(order, payments, { actor, allowNegativeStock = false, session }) {
  if (!Array.isArray(payments) || payments.length === 0) return [];

  const createdTransactions = [];
  for (const p of payments) {
    const amount = roundMoney(Number(p.amount) || 0);
    if (amount <= 0) {
      throw new AppError('Payment amount must be greater than zero.', 400);
    }

    if (p.idempotencyKey) {
      const existingTx = await PaymentTransaction.findOne({
        idempotencyKey: p.idempotencyKey,
      }).session(session);
      if (existingTx) {
        createdTransactions.push(existingTx);
        continue;
      }
    }

    if (roundMoney(order.paidAmount + amount) > roundMoney(order.totalAmount + 0.01)) {
      throw new AppError(
        `Payment exceeds remaining due amount (Due: ৳${order.dueAmount.toFixed(2)}).`,
        400,
        'OVERPAYMENT'
      );
    }

    const txNumber = await nextSequence('payment_tx', 'TXN', 10000, session);
    const [tx] = await PaymentTransaction.create(
      [
        {
          transactionNumber: txNumber,
          idempotencyKey: p.idempotencyKey || undefined,
          orderId: order._id,
          type: 'payment',
          paymentMethod: p.paymentMethod || 'cash',
          amount,
          reference: p.reference || '',
          notes: p.notes || '',
          processedBy: actor?._id || actor?.id || null,
        },
      ],
      { session }
    );
    createdTransactions.push(tx);

    order.paidAmount = roundMoney(order.paidAmount + amount);
    order.dueAmount = roundMoney(Math.max(0, order.totalAmount - order.paidAmount));
  }

  if (order.paidAmount >= order.totalAmount) {
    order.paymentStatus = 'Paid';
    order.dueAmount = 0;
    if (!['Completed', 'Paid', 'Cancelled', 'Refunded'].includes(order.status)) {
      order.status = 'Paid';
    }
    if (!order.completedAt) {
      order.completedAt = new Date();
    }
    await finalizeOrderCompletion(order, { actor, allowNegativeStock, session });
  } else if (order.paidAmount > 0) {
    order.paymentStatus = 'Partial';
  }

  return createdTransactions;
}

export async function finalizeOrderCompletion(
  order,
  { actor = null, allowNegativeStock = false, session = null } = {}
) {
  await deductInventoryForOrder(order, {
    actor,
    allowNegative: allowNegativeStock,
    session,
  });

  if (order.tableId) {
    await Table.findOneAndUpdate(
      { _id: order.tableId, currentOrderId: order._id },
      { $set: { status: 'Available', currentOrderId: null } },
      { session }
    );
  }

  if (order.customerId && !order._customerStatsSynced) {
    const settings = await getOrCreateSettings();
    const earnedPoints = Math.floor(
      (order.totalAmount / 100) * (settings.loyaltyConfig?.pointsPerBdt100 || 1)
    );
    await Customer.findByIdAndUpdate(
      order.customerId,
      {
        $inc: {
          totalSpending: order.totalAmount,
          orderCount: 1,
          loyaltyPoints: earnedPoints - (order.loyaltyPointsRedeemed || 0),
        },
        $set: { lastOrderAt: new Date() },
      },
      { session }
    );
    order._customerStatsSynced = true;
  }
}

export async function createOrder(data, actor) {
  return withTransaction(async (session) => {
    const settings = await getOrCreateSettings();
    const orderType = data.orderType || 'Dine-In';

    let table = null;
    if (orderType === 'Dine-In') {
      if (!data.tableId) {
        throw new AppError('A table must be selected for Dine-In orders.', 400);
      }
      table = await Table.findOneAndUpdate(
        { _id: data.tableId, status: { $in: ['Available', 'Reserved'] } },
        { $set: { status: 'Occupied' } },
        { new: true, session }
      );
      if (!table) {
        throw new AppError(
          'Selected table is currently occupied or unavailable.',
          409,
          'TABLE_OCCUPIED'
        );
      }
    }

    const customer = await resolveOrCreateCustomer(data, session);
    const computed = await buildOrderItemsAndTotals(
      data.items,
      settings,
      {
        discountType: data.discountType || 'None',
        discountValue: data.discountValue || 0,
        loyaltyPointsToRedeem: data.loyaltyPointsRedeemed || 0,
        customer,
      },
      session
    );

    const orderNumber = await nextSequence('order', 'ORD', 1000, session);
    const [order] = await Order.create(
      [
        {
          orderNumber,
          orderType,
          tableId: table?._id || null,
          tableName: table?.name || (orderType === 'Dine-In' ? '' : orderType),
          customerId: customer?._id || null,
          customerName: customer?.name || data.customerName?.trim() || 'Walk-in Guest',
          customerPhone: customer?.phone || data.customerPhone?.trim() || '',
          deliveryAddress: data.deliveryAddress?.trim() || '',
          ...computed,
          paidAmount: 0,
          dueAmount: computed.totalAmount,
          paymentStatus: 'Unpaid',
          status: data.status || 'Pending',
          servedByEmployeeId: table?.assignedEmployeeId || data.servedByEmployeeId || null,
          createdBy: actor?._id || actor?.id || null,
          notes: data.notes || '',
        },
      ],
      { session }
    );

    if (table) {
      table.currentOrderId = order._id;
      await table.save({ session });
    }

    if (Array.isArray(data.payments) && data.payments.length > 0) {
      await applyPaymentsInSession(order, data.payments, {
        actor,
        allowNegativeStock: Boolean(data.allowNegativeStock),
        session,
      });
      await order.save({ session });
    }

    await recordAuditLog({
      actor,
      module: 'Orders',
      action: 'Created order',
      entityType: 'Order',
      entityId: order._id,
      details: `${order.orderNumber} (${order.orderType}) — ৳${order.totalAmount.toFixed(2)}`,
      newValue: {
        orderNumber: order.orderNumber,
        totalAmount: order.totalAmount,
        status: order.status,
      },
      session,
    });

    return order;
  });
}

export async function updateOrderDetails(orderId, data, actor) {
  return withTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    if (!order) throw new AppError('Order not found.', 404);
    if (['Paid', 'Completed', 'Cancelled', 'Refunded'].includes(order.status)) {
      throw new AppError(
        `Cannot modify an order in ${order.status} status.`,
        409
      );
    }

    const previousSnapshot = {
      tableName: order.tableName,
      totalAmount: order.totalAmount,
      itemCount: order.items.length,
    };

    const settings = await getOrCreateSettings();

    if (data.tableId && String(data.tableId) !== String(order.tableId || '')) {
      const nextTable = await Table.findOneAndUpdate(
        { _id: data.tableId, status: { $in: ['Available', 'Reserved'] } },
        { $set: { status: 'Occupied', currentOrderId: order._id } },
        { new: true, session }
      );
      if (!nextTable) {
        throw new AppError('Target table is not available.', 409);
      }
      if (order.tableId) {
        await Table.findOneAndUpdate(
          { _id: order.tableId, currentOrderId: order._id },
          { $set: { status: 'Available', currentOrderId: null } },
          { session }
        );
      }
      order.tableId = nextTable._id;
      order.tableName = nextTable.name;
    }

    if (data.items) {
      const customer = order.customerId
        ? await Customer.findById(order.customerId).session(session)
        : null;
      const computed = await buildOrderItemsAndTotals(
        data.items,
        settings,
        {
          discountType: data.discountType ?? order.discountType,
          discountValue: data.discountValue ?? order.discountValue,
          loyaltyPointsToRedeem: order.loyaltyPointsRedeemed,
          customer,
        },
        session
      );
      Object.assign(order, computed);
      order.dueAmount = roundMoney(Math.max(0, order.totalAmount - order.paidAmount));
      if (order.paidAmount >= order.totalAmount && order.totalAmount > 0) {
        order.paymentStatus = 'Paid';
      }
    }

    if (data.customerName !== undefined) order.customerName = data.customerName.trim() || 'Walk-in Guest';
    if (data.customerPhone !== undefined) order.customerPhone = data.customerPhone.trim();
    if (data.notes !== undefined) order.notes = data.notes;

    await order.save({ session });

    await recordAuditLog({
      actor,
      module: 'Orders',
      action: 'Updated order',
      entityType: 'Order',
      entityId: order._id,
      details: `Updated ${order.orderNumber} (৳${order.totalAmount.toFixed(2)})`,
      previousValue: previousSnapshot,
      newValue: {
        tableName: order.tableName,
        totalAmount: order.totalAmount,
        itemCount: order.items.length,
      },
      session,
    });

    return order;
  });
}

export async function addOrderPayments(orderId, payments, { actor, allowNegativeStock = false } = {}) {
  return withTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    if (!order) throw new AppError('Order not found.', 404);
    if (['Cancelled', 'Refunded'].includes(order.status)) {
      throw new AppError(`Cannot record payment for a ${order.status} order.`, 409);
    }

    const transactions = await applyPaymentsInSession(order, payments, {
      actor,
      allowNegativeStock,
      session,
    });
    await order.save({ session });

    await recordAuditLog({
      actor,
      module: 'POS',
      action: 'Recorded payment',
      entityType: 'Order',
      entityId: order._id,
      details: `${order.orderNumber}: Paid ৳${order.paidAmount.toFixed(2)} / ৳${order.totalAmount.toFixed(2)} (${order.paymentStatus})`,
      newValue: {
        paidAmount: order.paidAmount,
        dueAmount: order.dueAmount,
        paymentStatus: order.paymentStatus,
      },
      session,
    });

    return { order, transactions };
  });
}

export async function updateOrderStatus(orderId, nextStatus, { actor, allowNegativeStock = false } = {}) {
  return withTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    if (!order) throw new AppError('Order not found.', 404);

    const prevStatus = order.status;
    if (prevStatus === 'Cancelled' || prevStatus === 'Refunded') {
      throw new AppError(`Order is already ${prevStatus} and cannot change status.`, 409);
    }

    if (nextStatus === 'Preparing' && !order.prepStartedAt) {
      order.prepStartedAt = new Date();
    }
    if ((nextStatus === 'Prepared to Serve' || nextStatus === 'Ready') && !order.readyAt) {
      order.readyAt = new Date();
      nextStatus = 'Prepared to Serve';
    }

    order.status = nextStatus;

    if (nextStatus === 'Completed' || nextStatus === 'Paid') {
      if (nextStatus === 'Paid' && order.paidAmount < order.totalAmount) {
        const remaining = roundMoney(order.totalAmount - order.paidAmount);
        if (remaining > 0) {
          await applyPaymentsInSession(
            order,
            [{ paymentMethod: 'cash', amount: remaining, notes: 'Marked Paid' }],
            { actor, allowNegativeStock, session }
          );
        }
      } else {
        await finalizeOrderCompletion(order, { actor, allowNegativeStock, session });
      }
      if (!order.completedAt) order.completedAt = new Date();
    }

    await order.save({ session });

    await recordAuditLog({
      actor,
      module: 'Orders',
      action: 'Changed order status',
      entityType: 'Order',
      entityId: order._id,
      details: `${order.orderNumber}: ${prevStatus} → ${order.status}`,
      previousValue: { status: prevStatus },
      newValue: { status: order.status },
      session,
    });

    return order;
  });
}

export async function transferOrderTable(orderId, targetTableId, actor) {
  return withTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    if (!order) throw new AppError('Order not found.', 404);
    if (order.orderType !== 'Dine-In') {
      throw new AppError('Only Dine-In orders can be transferred between tables.', 400);
    }
    if (['Paid', 'Completed', 'Cancelled', 'Refunded'].includes(order.status)) {
      throw new AppError('Cannot transfer a closed order.', 409);
    }

    const targetTable = await Table.findOneAndUpdate(
      { _id: targetTableId, status: { $in: ['Available', 'Reserved'] } },
      { $set: { status: 'Occupied', currentOrderId: order._id } },
      { new: true, session }
    );
    if (!targetTable) {
      throw new AppError('Target table is not available.', 409);
    }

    const oldTableName = order.tableName;
    if (order.tableId) {
      await Table.findOneAndUpdate(
        { _id: order.tableId, currentOrderId: order._id },
        { $set: { status: 'Available', currentOrderId: null } },
        { session }
      );
    }

    order.tableId = targetTable._id;
    order.tableName = targetTable.name;
    await order.save({ session });

    await recordAuditLog({
      actor,
      module: 'Tables',
      action: 'Transferred order table',
      entityType: 'Order',
      entityId: order._id,
      details: `${order.orderNumber}: ${oldTableName} → ${targetTable.name}`,
      previousValue: { table: oldTableName },
      newValue: { table: targetTable.name },
      session,
    });

    return order;
  });
}

export async function cancelOrder(orderId, { reason, restoreStock = true, actor }) {
  return withTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    if (!order) throw new AppError('Order not found.', 404);
    if (order.status === 'Cancelled') {
      throw new AppError('Order is already cancelled.', 409);
    }
    if (order.paidAmount > order.refundedAmount) {
      throw new AppError(
        'Cannot cancel an order with unrefunded payments. Process a refund first.',
        409
      );
    }

    const prevStatus = order.status;
    if (restoreStock && order.inventoryDeducted) {
      await reverseInventoryForOrder(order, {
        actor,
        reason: reason || 'Order cancelled',
        session,
      });
    }

    if (order.tableId) {
      await Table.findOneAndUpdate(
        { _id: order.tableId, currentOrderId: order._id },
        { $set: { status: 'Available', currentOrderId: null } },
        { session }
      );
    }

    order.status = 'Cancelled';
    order.cancelledAt = new Date();
    order.cancellationReason = reason || 'Cancelled by authorized user';
    order.cancelledBy = actor?._id || actor?.id || null;
    await order.save({ session });

    await recordAuditLog({
      actor,
      module: 'Orders',
      action: 'Cancelled order',
      entityType: 'Order',
      entityId: order._id,
      details: `${order.orderNumber} cancelled (${order.cancellationReason})`,
      previousValue: { status: prevStatus },
      newValue: { status: 'Cancelled', reason: order.cancellationReason },
      session,
    });

    return order;
  });
}

export async function refundOrder(orderId, { amount, paymentMethod = 'cash', reason, restoreStock = false, actor }) {
  return withTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    if (!order) throw new AppError('Order not found.', 404);

    const refundableBalance = roundMoney(order.paidAmount - order.refundedAmount);
    if (refundableBalance <= 0) {
      throw new AppError('No refundable balance remaining on this order.', 409);
    }

    const refundAmount = roundMoney(amount ?? refundableBalance);
    if (refundAmount <= 0 || refundAmount > refundableBalance) {
      throw new AppError(
        `Invalid refund amount. Maximum refundable: ৳${refundableBalance.toFixed(2)}.`,
        400
      );
    }

    const prevSnapshot = {
      status: order.status,
      paymentStatus: order.paymentStatus,
      refundedAmount: order.refundedAmount,
    };

    const txNumber = await nextSequence('payment_tx', 'RFD', 10000, session);
    const [tx] = await PaymentTransaction.create(
      [
        {
          transactionNumber: txNumber,
          orderId: order._id,
          type: 'refund',
          paymentMethod,
          amount: refundAmount,
          notes: reason || 'Customer refund',
          processedBy: actor?._id || actor?.id || null,
          authorizedBy: actor?._id || actor?.id || null,
        },
      ],
      { session }
    );

    order.refundedAmount = roundMoney(order.refundedAmount + refundAmount);
    const isFullRefund = order.refundedAmount >= order.paidAmount;
    order.paymentStatus = isFullRefund ? 'Refunded' : 'Partially Refunded';
    if (isFullRefund) {
      order.status = 'Refunded';
      if (order.tableId) {
        await Table.findOneAndUpdate(
          { _id: order.tableId, currentOrderId: order._id },
          { $set: { status: 'Available', currentOrderId: null } },
          { session }
        );
      }
    }
    order.refundReason = reason || order.refundReason;

    if (restoreStock && order.inventoryDeducted) {
      await reverseInventoryForOrder(order, {
        actor,
        reason: reason || 'Order refunded',
        session,
      });
    }

    await order.save({ session });

    await recordAuditLog({
      actor,
      module: 'Orders',
      action: 'Refunded order',
      entityType: 'Order',
      entityId: order._id,
      details: `${order.orderNumber}: Refunded ৳${refundAmount.toFixed(2)} (${reason || 'No reason'})`,
      previousValue: prevSnapshot,
      newValue: {
        status: order.status,
        paymentStatus: order.paymentStatus,
        refundedAmount: order.refundedAmount,
      },
      session,
    });

    return { order, transaction: tx };
  });
}
