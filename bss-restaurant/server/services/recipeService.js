import { FoodItem } from '../models/FoodItem.js';
import { Ingredient } from '../models/Ingredient.js';
import { convertQuantity } from '../utils/unitConversion.js';
import { roundMoney } from '../utils/validators.js';

/**
 * Recalculates ingredient cost, production cost, gross profit, and food cost %
 * for a single FoodItem document or all FoodItems referencing an ingredient.
 */
export function computeFoodCostFields(food, ingredientMap) {
  let ingredientCost = 0;
  for (const line of food.recipe || []) {
    const ing = ingredientMap.get(String(line.ingredientId?._id || line.ingredientId));
    if (!ing) continue;
    const qtyInStockUnit = convertQuantity(line.quantity, line.unit, ing.unit);
    ingredientCost += qtyInStockUnit * (ing.purchasePrice || 0);
  }

  ingredientCost = roundMoney(ingredientCost);
  const productionCost = roundMoney(
    ingredientCost + (food.packagingCost || 0) + (food.overheadCost || 0)
  );
  const sellingPrice = Number(food.discountedPrice ?? food.price ?? 0);
  const grossProfitPerItem = roundMoney(sellingPrice - productionCost);
  const foodCostPercentage =
    sellingPrice > 0 ? roundMoney((productionCost / sellingPrice) * 100) : 0;

  return {
    ingredientCost,
    productionCost,
    grossProfitPerItem,
    foodCostPercentage,
  };
}

export async function recalculateFoodCostsForIngredient(ingredientId, session = null) {
  const foods = await FoodItem.find({ 'recipe.ingredientId': ingredientId }).session(session);
  if (!foods.length) return 0;

  const allIngredientIds = new Set();
  for (const food of foods) {
    for (const line of food.recipe || []) {
      allIngredientIds.add(String(line.ingredientId));
    }
  }

  const ingredients = await Ingredient.find({
    _id: { $in: [...allIngredientIds] },
  })
    .session(session)
    .lean();

  const ingredientMap = new Map(ingredients.map((i) => [String(i._id), i]));

  for (const food of foods) {
    const metrics = computeFoodCostFields(food, ingredientMap);
    Object.assign(food, metrics);
    await food.save({ session });
  }

  return foods.length;
}

export async function recalculateFoodCostForItem(foodId, session = null) {
  const food = await FoodItem.findById(foodId).session(session);
  if (!food) return null;

  const ingredientIds = (food.recipe || []).map((r) => r.ingredientId);
  const ingredients = await Ingredient.find({ _id: { $in: ingredientIds } })
    .session(session)
    .lean();
  const ingredientMap = new Map(ingredients.map((i) => [String(i._id), i]));

  const metrics = computeFoodCostFields(food, ingredientMap);
  Object.assign(food, metrics);
  await food.save({ session });
  return food;
}
