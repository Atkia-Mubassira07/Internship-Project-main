import { Router } from 'express';
import { z } from 'zod';
import { Supplier, SupplierPayment } from '../models/Supplier.js';
import { PurchaseOrder, PurchaseRequisition } from '../models/PurchaseOrder.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import { nextSequence } from '../utils/sequences.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';
import {
  createPurchaseRequisition,
  createPurchaseOrder,
  approvePurchaseOrder,
  receivePurchaseOrder,
  returnPurchaseItems,
  recordSupplierPayment,
} from '../services/purchaseService.js';
import { recordAuditLog } from '../services/auditService.js';

const router = Router();
router.use(authenticate);

// Suppliers
router.get('/suppliers', requirePermission('suppliers:view'), async (req, res, next) => {
  try {
    const filter = { isActive: true };
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ name: rx }, { contactPerson: rx }, { phone: rx }];
    }
    const suppliers = await Supplier.find(filter)
      .populate('suppliedProductIds', 'name unit purchasePrice')
      .sort({ name: 1 })
      .lean();
    res.json({ success: true, suppliers });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/suppliers',
  requirePermission('suppliers:manage'),
  validateBody(z.object({
    name: z.string().min(2).max(120),
    contactPerson: z.string().optional().default(''),
    phone: z.string().min(6),
    email: z.string().optional().default(''),
    address: z.string().optional().default(''),
    suppliedCategories: z.array(z.string()).optional().default([]),
    suppliedProductIds: z.array(z.string()).optional().default([]),
    rating: z.number().min(1).max(5).optional().default(5),
    notes: z.string().optional().default(''),
  })),
  async (req, res, next) => {
    try {
      const supplierCode = await nextSequence('supplier', 'SUP', 100);
      const supplier = await Supplier.create({
        supplierCode,
        ...req.validatedBody,
      });
      await recordAuditLog({
        actor: req.user,
        module: 'Suppliers',
        action: 'Added supplier',
        entityType: 'Supplier',
        entityId: supplier._id,
        details: `${supplier.name} (${supplier.supplierCode})`,
      });
      res.status(201).json({ success: true, supplier });
    } catch (err) {
      next(err);
    }
  }
);

router.put('/suppliers/:id', requirePermission('suppliers:manage'), async (req, res, next) => {
  try {
    const supplier = await Supplier.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!supplier) throw new AppError('Supplier not found.', 404);
    res.json({ success: true, supplier });
  } catch (err) {
    next(err);
  }
});

router.get('/suppliers/:id/ledger', requirePermission('suppliers:view'), async (req, res, next) => {
  try {
    const [supplier, purchaseOrders, payments] = await Promise.all([
      Supplier.findById(req.params.id).lean(),
      PurchaseOrder.find({ supplierId: req.params.id }).sort({ createdAt: -1 }).lean(),
      SupplierPayment.find({ supplierId: req.params.id }).sort({ paidAt: -1 }).lean(),
    ]);
    if (!supplier) throw new AppError('Supplier not found.', 404);
    res.json({ success: true, supplier, purchaseOrders, payments });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/suppliers/:id/payments',
  requirePermission('suppliers:pay'),
  validateBody(z.object({
    purchaseOrderId: z.string().nullable().optional(),
    amount: z.number().positive(),
    paymentMethod: z.enum(['cash', 'bank', 'card', 'bkash', 'nagad', 'rocket']).optional().default('bank'),
    reference: z.string().optional().default(''),
    notes: z.string().optional().default(''),
  })),
  async (req, res, next) => {
    try {
      const result = await recordSupplierPayment({
        supplierId: req.params.id,
        ...req.validatedBody,
        actor: req.user,
      });
      res.status(201).json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
);

// Requisitions
router.get('/requisitions', requirePermission('purchases:view'), async (_req, res, next) => {
  try {
    const requisitions = await PurchaseRequisition.find()
      .populate('requestedBy', 'name role')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, requisitions });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/requisitions',
  requirePermission('purchases:create'),
  async (req, res, next) => {
    try {
      const requisition = await createPurchaseRequisition(req.body, req.user);
      res.status(201).json({ success: true, requisition });
    } catch (err) {
      next(err);
    }
  }
);

router.patch('/requisitions/:id/status', requirePermission('purchases:approve'), async (req, res, next) => {
  try {
    const requisition = await PurchaseRequisition.findByIdAndUpdate(
      req.params.id,
      { $set: { status: req.body.status, approvedBy: req.user._id } },
      { new: true }
    );
    if (!requisition) throw new AppError('Requisition not found.', 404);
    res.json({ success: true, requisition });
  } catch (err) {
    next(err);
  }
});

// Purchase Orders
router.get('/purchases', requirePermission('purchases:view'), async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 20 });
    const filter = {};
    if (req.query.status && req.query.status !== 'All') filter.status = req.query.status;
    if (req.query.supplierId) filter.supplierId = req.query.supplierId;

    const [items, total] = await Promise.all([
      PurchaseOrder.find(filter)
        .populate('supplierId', 'name supplierCode phone')
        .populate('createdBy', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PurchaseOrder.countDocuments(filter),
    ]);

    res.json({
      success: true,
      ...buildPaginatedResponse(items, total, { page, limit }),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/purchases', requirePermission('purchases:create'), async (req, res, next) => {
  try {
    const po = await createPurchaseOrder(req.body, req.user);
    res.status(201).json({ success: true, purchaseOrder: po });
  } catch (err) {
    next(err);
  }
});

router.post('/purchases/:id/approve', requirePermission('purchases:approve'), async (req, res, next) => {
  try {
    const po = await approvePurchaseOrder(req.params.id, req.user);
    res.json({ success: true, purchaseOrder: po });
  } catch (err) {
    next(err);
  }
});

router.post('/purchases/:id/receive', requirePermission('purchases:receive'), async (req, res, next) => {
  try {
    const result = await receivePurchaseOrder(req.params.id, {
      items: req.body.items,
      idempotencyKey: req.body.idempotencyKey,
      invoiceNumber: req.body.invoiceNumber,
      actor: req.user,
    });
    res.json({ success: true, purchaseOrder: result.po, duplicatePrevented: result.duplicatePrevented });
  } catch (err) {
    next(err);
  }
});

router.post('/purchases/:id/return', requirePermission('purchases:receive'), async (req, res, next) => {
  try {
    const po = await returnPurchaseItems(req.params.id, {
      items: req.body.items || [],
      reason: req.body.reason || 'Damaged or rejected goods',
      actor: req.user,
    });
    res.json({ success: true, purchaseOrder: po });
  } catch (err) {
    next(err);
  }
});

export default router;
