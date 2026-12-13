import { Router } from 'express';
import { z } from 'zod';
import { FoodCategory, FoodItem } from '../models/FoodItem.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import { recalculateFoodCostForItem } from '../services/recipeService.js';
import { recordAuditLog } from '../services/auditService.js';
import { roundMoney } from '../utils/validators.js';

const router = Router();
router.use(authenticate);

function computeDiscounted(price, discountType, discountValue) {
  const p = Math.max(0, Number(price) || 0);
  const d = Math.max(0, Number(discountValue) || 0);
  if (discountType === 'Percentage') {
    const clamped = Math.min(100, d);
    return {
      discount: `${clamped}%`,
      discountedPrice: roundMoney(Math.max(0, p - (p * clamped) / 100)),
    };
  }
  if (discountType === 'Fixed') {
    return {
      discount: `৳${d.toFixed(2)}`,
      discountedPrice: roundMoney(Math.max(0, p - d)),
    };
  }
  return { discount: 'None', discountedPrice: roundMoney(p) };
}

// Categories
router.get('/categories', requirePermission('menu:view'), async (_req, res, next) => {
  try {
    const categories = await FoodCategory.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
    res.json({ success: true, categories });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/categories',
  requirePermission('menu:manage'),
  validateBody(z.object({ name: z.string().min(1).max(80), description: z.string().optional().default('') })),
  async (req, res, next) => {
    try {
      const category = await FoodCategory.create({
        name: req.validatedBody.name.trim(),
        description: req.validatedBody.description,
      });
      res.status(201).json({ success: true, category });
    } catch (err) {
      next(err);
    }
  }
);

// Menu Items
router.get('/items', requirePermission('menu:view'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.includeInactive !== 'true') filter.isActive = true;
    if (req.query.categoryId && req.query.categoryId !== 'All') filter.categoryId = req.query.categoryId;
    if (req.query.availableOnly === 'true') filter.isAvailable = true;
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ name: rx }, { description: rx }, { categoryName: rx }];
    }

    const items = await FoodItem.find(filter)
      .populate('categoryId', 'name')
      .populate('recipe.ingredientId', 'name unit purchasePrice currentStock')
      .sort({ name: 1 })
      .lean();
    res.json({ success: true, items });
  } catch (err) {
    next(err);
  }
});

router.post('/items', requirePermission('menu:manage'), async (req, res, next) => {
  try {
    const b = req.body;
    if (!b.name?.trim()) throw new AppError('Food name is required.', 400);
    const price = Number(b.price) || 0;
    const discountType = b.discountType || 'None';
    const discountValue = Number(b.discountValue) || 0;
    const { discount, discountedPrice } = computeDiscounted(price, discountType, discountValue);

    let categoryName = b.categoryName || 'Main Course';
    if (b.categoryId) {
      const cat = await FoodCategory.findById(b.categoryId).lean();
      if (cat) categoryName = cat.name;
    }

    const food = await FoodItem.create({
      name: b.name.trim(),
      categoryId: b.categoryId || null,
      categoryName,
      description: b.description?.trim() || 'Freshly prepared signature dish',
      price,
      discountType,
      discountValue,
      discount,
      discountedPrice,
      isAvailable: b.isAvailable !== undefined ? Boolean(b.isAvailable) : true,
      isSpecialOffer: Boolean(b.isSpecialOffer),
      offerLabel: b.offerLabel || '',
      prepTimeMinutes: Number(b.prepTimeMinutes) || 15,
      image: b.image || '',
      variants: Array.isArray(b.variants) ? b.variants : [],
      addOns: Array.isArray(b.addOns) ? b.addOns : [],
      recipe: Array.isArray(b.recipe) ? b.recipe : [],
      packagingCost: Number(b.packagingCost) || 0,
      overheadCost: Number(b.overheadCost) || 0,
    });

    const updated = await recalculateFoodCostForItem(food._id);

    await recordAuditLog({
      actor: req.user,
      module: 'Menu',
      action: 'Added menu item',
      entityType: 'FoodItem',
      entityId: food._id,
      details: `${food.name} — ৳${food.discountedPrice}`,
    });

    res.status(201).json({ success: true, item: updated || food });
  } catch (err) {
    next(err);
  }
});

router.put('/items/:id', requirePermission('menu:manage'), async (req, res, next) => {
  try {
    const food = await FoodItem.findById(req.params.id);
    if (!food) throw new AppError('Menu item not found.', 404);

    const b = req.body;
    const prev = { name: food.name, price: food.price, discountedPrice: food.discountedPrice };

    if (b.name !== undefined) food.name = String(b.name).trim();
    if (b.description !== undefined) food.description = String(b.description).trim();
    if (b.categoryId !== undefined) {
      food.categoryId = b.categoryId || null;
      if (b.categoryId) {
        const cat = await FoodCategory.findById(b.categoryId).lean();
        if (cat) food.categoryName = cat.name;
      }
    }
    if (b.categoryName !== undefined) food.categoryName = b.categoryName;
    if (b.price !== undefined) food.price = Number(b.price) || 0;
    if (b.discountType !== undefined) food.discountType = b.discountType;
    if (b.discountValue !== undefined) food.discountValue = Number(b.discountValue) || 0;

    const { discount, discountedPrice } = computeDiscounted(
      food.price,
      food.discountType,
      food.discountValue
    );
    food.discount = discount;
    food.discountedPrice = discountedPrice;

    if (b.isAvailable !== undefined) food.isAvailable = Boolean(b.isAvailable);
    if (b.isActive !== undefined) food.isActive = Boolean(b.isActive);
    if (b.isSpecialOffer !== undefined) food.isSpecialOffer = Boolean(b.isSpecialOffer);
    if (b.offerLabel !== undefined) food.offerLabel = b.offerLabel;
    if (b.prepTimeMinutes !== undefined) food.prepTimeMinutes = Number(b.prepTimeMinutes) || 15;
    if (b.image !== undefined) food.image = b.image;
    if (Array.isArray(b.variants)) food.variants = b.variants;
    if (Array.isArray(b.addOns)) food.addOns = b.addOns;
    if (Array.isArray(b.recipe)) food.recipe = b.recipe;
    if (b.packagingCost !== undefined) food.packagingCost = Number(b.packagingCost) || 0;
    if (b.overheadCost !== undefined) food.overheadCost = Number(b.overheadCost) || 0;

    await food.save();
    const updated = await recalculateFoodCostForItem(food._id);

    await recordAuditLog({
      actor: req.user,
      module: 'Menu',
      action: 'Updated menu item',
      entityType: 'FoodItem',
      entityId: food._id,
      details: `${food.name} — ৳${food.discountedPrice}`,
      previousValue: prev,
      newValue: { name: food.name, price: food.price, discountedPrice: food.discountedPrice },
    });

    res.json({ success: true, item: updated || food });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/items/:id/recipe',
  requirePermission('recipes:manage'),
  async (req, res, next) => {
    try {
      const food = await FoodItem.findById(req.params.id);
      if (!food) throw new AppError('Menu item not found.', 404);

      food.recipe = Array.isArray(req.body.recipe) ? req.body.recipe : [];
      if (req.body.packagingCost !== undefined) {
        food.packagingCost = Number(req.body.packagingCost) || 0;
      }
      if (req.body.overheadCost !== undefined) {
        food.overheadCost = Number(req.body.overheadCost) || 0;
      }
      await food.save();
      const updated = await recalculateFoodCostForItem(food._id);
      const populated = await FoodItem.findById(updated._id)
        .populate('recipe.ingredientId', 'name unit purchasePrice currentStock')
        .lean();

      await recordAuditLog({
        actor: req.user,
        module: 'Recipes',
        action: 'Updated recipe',
        entityType: 'FoodItem',
        entityId: food._id,
        details: `${food.name}: ${food.recipe.length} ingredient(s), cost ৳${populated.productionCost.toFixed(2)}`,
      });

      res.json({ success: true, item: populated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/items/:id', requirePermission('menu:manage'), async (req, res, next) => {
  try {
    const food = await FoodItem.findById(req.params.id);
    if (!food) throw new AppError('Menu item not found.', 404);
    food.isActive = false;
    food.isAvailable = false;
    await food.save();

    await recordAuditLog({
      actor: req.user,
      module: 'Menu',
      action: 'Deactivated menu item',
      entityType: 'FoodItem',
      entityId: food._id,
      details: food.name,
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
