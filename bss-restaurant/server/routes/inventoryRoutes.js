import { Router } from 'express';
import { z } from 'zod';
import { Ingredient, StockMovement } from '../models/Ingredient.js';
import { INVENTORY_UNITS } from '../constants/defaults.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';
import { roundMoney } from '../utils/validators.js';
import { recordManualStockAdjustment } from '../services/inventoryService.js';
import { recalculateFoodCostsForIngredient } from '../services/recipeService.js';
import { recordAuditLog } from '../services/auditService.js';

const router = Router();
router.use(authenticate);

const ingredientSchema = z.object({
  name: z.string().min(1).max(120),
  sku: z.string().optional(),
  category: z.string().optional().default('Dry Goods'),
  unit: z.enum(INVENTORY_UNITS),
  currentStock: z.number().min(0).optional().default(0),
  minimumStock: z.number().min(0).optional().default(5),
  purchasePrice: z.number().min(0),
  expiryDate: z.string().nullable().optional(),
  storageLocation: z.string().optional().default('Main Store'),
  preferredSupplierId: z.string().nullable().optional(),
});

router.get('/ingredients', requirePermission('inventory:view'), async (req, res, next) => {
  try {
    const filter = { isActive: true };
    if (req.query.category && req.query.category !== 'All') filter.category = req.query.category;
    if (req.query.lowStockOnly === 'true') {
      filter.$expr = { $lte: ['$currentStock', '$minimumStock'] };
    }
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ name: rx }, { category: rx }, { storageLocation: rx }, { sku: rx }];
    }

    const items = await Ingredient.find(filter)
      .populate('preferredSupplierId', 'name')
      .sort({ name: 1 })
      .lean();

    const totalValuation = roundMoney(
      items.reduce((sum, i) => sum + Math.max(0, i.currentStock) * (i.purchasePrice || 0), 0)
    );
    const lowStockCount = items.filter((i) => i.currentStock <= i.minimumStock).length;

    res.json({
      success: true,
      items: items.map((i) => ({
        ...i,
        stockValue: roundMoney(Math.max(0, i.currentStock) * (i.purchasePrice || 0)),
        isLowStock: i.currentStock <= i.minimumStock,
      })),
      summary: {
        totalItems: items.length,
        totalValuation,
        lowStockCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/ingredients',
  requirePermission('inventory:manage'),
  validateBody(ingredientSchema),
  async (req, res, next) => {
    try {
      const b = req.validatedBody;
      const item = await Ingredient.create({
        ...b,
        name: b.name.trim(),
        expiryDate: b.expiryDate ? new Date(b.expiryDate) : null,
        preferredSupplierId: b.preferredSupplierId || null,
      });

      if (item.currentStock > 0) {
        await StockMovement.create({
          ingredientId: item._id,
          type: 'stock_in',
          quantityChange: item.currentStock,
          previousStock: 0,
          newStock: item.currentStock,
          unitCost: item.purchasePrice,
          totalCost: roundMoney(item.currentStock * item.purchasePrice),
          reason: 'Opening stock',
          referenceType: 'Opening',
          referenceId: String(item._id),
          createdBy: req.user._id,
        });
      }

      await recordAuditLog({
        actor: req.user,
        module: 'Inventory',
        action: 'Created ingredient',
        entityType: 'Ingredient',
        entityId: item._id,
        details: `${item.name} (${item.currentStock} ${item.unit} @ ৳${item.purchasePrice})`,
      });

      res.status(201).json({ success: true, item });
    } catch (err) {
      next(err);
    }
  }
);

router.put('/ingredients/:id', requirePermission('inventory:manage'), async (req, res, next) => {
  try {
    const item = await Ingredient.findById(req.params.id);
    if (!item) throw new AppError('Ingredient not found.', 404);

    const prevPrice = item.purchasePrice;
    const fields = [
      'name',
      'sku',
      'category',
      'unit',
      'minimumStock',
      'purchasePrice',
      'storageLocation',
      'preferredSupplierId',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) item[f] = req.body[f] === '' ? null : req.body[f];
    }
    if (req.body.expiryDate !== undefined) {
      item.expiryDate = req.body.expiryDate ? new Date(req.body.expiryDate) : null;
    }
    await item.save();

    if (prevPrice !== item.purchasePrice) {
      await recalculateFoodCostsForIngredient(item._id);
    }

    await recordAuditLog({
      actor: req.user,
      module: 'Inventory',
      action: 'Updated ingredient',
      entityType: 'Ingredient',
      entityId: item._id,
      details: `${item.name} (Purchase price: ৳${prevPrice} → ৳${item.purchasePrice})`,
    });

    res.json({ success: true, item });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/adjust',
  requirePermission('inventory:adjust', 'inventory:manage'),
  validateBody(z.object({
    ingredientId: z.string().min(1),
    mode: z.enum(['stock_in', 'stock_out', 'adjustment', 'wastage', 'physical_count']),
    quantity: z.number().optional(),
    newCount: z.number().min(0).optional(),
    unitCost: z.number().min(0).optional(),
    reason: z.string().optional().default(''),
    allowNegative: z.boolean().optional().default(false),
  })),
  async (req, res, next) => {
    try {
      const allowNeg =
        Boolean(req.validatedBody.allowNegative) &&
        (req.user.role === 'superadmin' ||
          req.user.permissions.includes('inventory:allow_negative'));

      const result = await recordManualStockAdjustment({
        ...req.validatedBody,
        allowNegative: allowNeg,
        actor: req.user,
      });
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/movements', requirePermission('inventory:view'), async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 30 });
    const filter = {};
    if (req.query.ingredientId) filter.ingredientId = req.query.ingredientId;
    if (req.query.type && req.query.type !== 'All') filter.type = req.query.type;

    const [items, total] = await Promise.all([
      StockMovement.find(filter)
        .populate('ingredientId', 'name unit category')
        .populate('createdBy', 'name role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      StockMovement.countDocuments(filter),
    ]);

    res.json({
      success: true,
      ...buildPaginatedResponse(items, total, { page, limit }),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
