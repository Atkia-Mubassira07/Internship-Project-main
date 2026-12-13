import { Ingredient, StockMovement } from '../models/Ingredient.js';
import { FoodItem } from '../models/FoodItem.js';
import { AppError } from '../middleware/errorHandler.js';
import { convertQuantity } from '../utils/unitConversion.js';
import { roundMoney, roundQty } from '../utils/validators.js';
import { recordAuditLog } from './auditService.js';

/**
 * Atomically adjusts stock for an ingredient and records a StockMovement entry.
 * Prevents negative stock unless `allowNegative` is explicitly true.
 */
export async function adjustIngredientStock({
  ingredientId,
  deltaInIngredientUnit,
  type,
  unitCost = null,
  reason = '',
  referenceType = '',
  referenceId = '',
  actor = null,
  allowNegative = false,
  session = null,
}) {
  const delta = roundQty(deltaInIngredientUnit);
  if (delta === 0) return null;

  const filter = { _id: ingredientId };
  if (delta < 0 && !allowNegative) {
    filter.currentStock = { $gte: Math.abs(delta) };
  }

  const updated = await Ingredient.findOneAndUpdate(
    filter,
    { $inc: { currentStock: delta } },
    { new: true, session }
  );

  if (!updated) {
    const existing = await Ingredient.findById(ingredientId).session(session).lean();
    if (!existing) {
      throw new AppError('Ingredient not found.', 404, 'INGREDIENT_NOT_FOUND');
    }
    throw new AppError(
      `Insufficient stock for ${existing.name}. Available: ${existing.currentStock} ${existing.unit}, required: ${Math.abs(delta)} ${existing.unit}.`,
      409,
      'INSUFFICIENT_STOCK'
    );
  }

  const newStock = roundQty(updated.currentStock);
  const previousStock = roundQty(newStock - delta);
  if (newStock !== updated.currentStock) {
    updated.currentStock = newStock;
    await updated.save({ session });
  }

  const effectiveCost = unitCost !== null ? Number(unitCost) : updated.purchasePrice;
  const totalCost = roundMoney(Math.abs(delta) * effectiveCost);

  const [movement] = await StockMovement.create(
    [
      {
        ingredientId: updated._id,
        type,
        quantityChange: delta,
        previousStock,
        newStock,
        unitCost: effectiveCost,
        totalCost,
        reason,
        referenceType,
        referenceId: referenceId ? String(referenceId) : '',
        createdBy: actor?._id || actor?.id || null,
      },
    ],
    { session }
  );

  return { ingredient: updated, movement };
}

/**
 * Computes aggregated ingredient requirements for an order's items based on FoodItem recipes,
 * and deducts stock atomically inside the provided session.
 */
export async function deductInventoryForOrder(
  order,
  { actor = null, allowNegative = false, session = null } = {}
) {
  if (order.inventoryDeducted) {
    return { deducted: false, movements: [] };
  }

  const foodIds = [...new Set(order.items.map((i) => String(i.foodId)))];
  const foods = await FoodItem.find({ _id: { $in: foodIds } })
    .session(session)
    .lean();
  const foodMap = new Map(foods.map((f) => [String(f._id), f]));

  const allIngredientIds = new Set();
  for (const food of foods) {
    for (const line of food.recipe || []) {
      allIngredientIds.add(String(line.ingredientId));
    }
  }

  if (allIngredientIds.size === 0) {
    order.inventoryDeducted = true;
    order.inventoryDeductionAt = new Date();
    return { deducted: true, movements: [] };
  }

  const ingredients = await Ingredient.find({
    _id: { $in: [...allIngredientIds] },
  })
    .session(session)
    .lean();
  const ingredientMap = new Map(ingredients.map((i) => [String(i._id), i]));

  // Aggregate total required quantity per ingredient in the ingredient's own stock unit
  const requiredByIngredient = new Map();
  for (const item of order.items) {
    const food = foodMap.get(String(item.foodId));
    if (!food || !food.recipe?.length) continue;

    for (const line of food.recipe) {
      const ing = ingredientMap.get(String(line.ingredientId));
      if (!ing) continue;
      const perUnitInStockUnit = convertQuantity(line.quantity, line.unit, ing.unit);
      const totalNeeded = roundQty(perUnitInStockUnit * item.qty);
      const key = String(ing._id);
      requiredByIngredient.set(key, roundQty((requiredByIngredient.get(key) || 0) + totalNeeded));
    }
  }

  const movements = [];
  for (const [ingredientId, qtyNeeded] of requiredByIngredient.entries()) {
    if (qtyNeeded <= 0) continue;
    const res = await adjustIngredientStock({
      ingredientId,
      deltaInIngredientUnit: -qtyNeeded,
      type: 'sale_deduction',
      reason: `Order ${order.orderNumber} completed`,
      referenceType: 'Order',
      referenceId: order._id,
      actor,
      allowNegative,
      session,
    });
    if (res?.movement) movements.push(res.movement);
  }

  order.inventoryDeducted = true;
  order.inventoryDeductionAt = new Date();
  order.allowNegativeStockOverride = Boolean(allowNegative);

  return { deducted: true, movements };
}

/**
 * Reverses previously deducted stock if a completed order is cancelled or refunded.
 */
export async function reverseInventoryForOrder(
  order,
  { actor = null, reason = 'Order cancelled/refunded', session = null } = {}
) {
  if (!order.inventoryDeducted) {
    return { reversed: false, movements: [] };
  }

  const saleMovements = await StockMovement.find({
    referenceType: 'Order',
    referenceId: String(order._id),
    type: 'sale_deduction',
  })
    .session(session)
    .lean();

  const movements = [];
  for (const mov of saleMovements) {
    const restoreQty = Math.abs(mov.quantityChange);
    if (restoreQty <= 0) continue;
    const res = await adjustIngredientStock({
      ingredientId: mov.ingredientId,
      deltaInIngredientUnit: restoreQty,
      type: 'sale_reversal',
      unitCost: mov.unitCost,
      reason: `${reason} (${order.orderNumber})`,
      referenceType: 'Order',
      referenceId: order._id,
      actor,
      allowNegative: true,
      session,
    });
    if (res?.movement) movements.push(res.movement);
  }

  order.inventoryDeducted = false;
  return { reversed: true, movements };
}

export async function recordManualStockAdjustment({
  ingredientId,
  mode, // 'stock_in' | 'stock_out' | 'adjustment' | 'wastage' | 'physical_count'
  quantity,
  newCount,
  unitCost,
  reason,
  actor,
  allowNegative = false,
  session = null,
}) {
  const ing = await Ingredient.findById(ingredientId).session(session);
  if (!ing) {
    throw new AppError('Ingredient not found.', 404);
  }

  let delta;
  if (mode === 'physical_count') {
    if (newCount === undefined || newCount === null || Number(newCount) < 0) {
      throw new AppError('Valid physical count (>= 0) is required.', 400);
    }
    delta = roundQty(Number(newCount) - ing.currentStock);
  } else if (mode === 'stock_in') {
    delta = Math.abs(Number(quantity) || 0);
  } else if (mode === 'stock_out' || mode === 'wastage') {
    delta = -Math.abs(Number(quantity) || 0);
  } else {
    delta = Number(quantity) || 0;
  }

  if (delta === 0) {
    return { ingredient: ing, movement: null };
  }

  const prevStock = ing.currentStock;
  const result = await adjustIngredientStock({
    ingredientId,
    deltaInIngredientUnit: delta,
    type: mode,
    unitCost: unitCost ?? ing.purchasePrice,
    reason: reason || `Manual ${mode.replace('_', ' ')}`,
    referenceType: 'Manual',
    referenceId: String(ing._id),
    actor,
    allowNegative,
    session,
  });

  await recordAuditLog({
    actor,
    module: 'Inventory',
    action: `Stock ${mode.replace('_', ' ')}`,
    entityType: 'Ingredient',
    entityId: ing._id,
    details: `${ing.name}: ${prevStock} → ${result.ingredient.currentStock} ${ing.unit} (${reason || 'No reason'})`,
    previousValue: { currentStock: prevStock },
    newValue: { currentStock: result.ingredient.currentStock },
    session,
  });

  return result;
}
