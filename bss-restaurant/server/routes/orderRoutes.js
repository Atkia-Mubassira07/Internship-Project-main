import { Router } from 'express';
import { z } from 'zod';
import { Order, PaymentTransaction } from '../models/Order.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validateBody } from '../middleware/validate.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';
import { resolveDateRange } from '../utils/dateRange.js';
import {
  createOrder,
  updateOrderDetails,
  addOrderPayments,
  updateOrderStatus,
  transferOrderTable,
  cancelOrder,
  refundOrder,
} from '../services/orderService.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();
router.use(authenticate);

const orderItemInput = z.object({
  foodId: z.string().min(1),
  qty: z.number().int().min(1),
  variantName: z.string().optional().default(''),
  addOns: z.array(z.any()).optional().default([]),
  modifiers: z.array(z.string()).optional().default([]),
  specialInstructions: z.string().optional().default(''),
});

const paymentInput = z.object({
  paymentMethod: z.string().min(1),
  amount: z.number().positive(),
  reference: z.string().optional().default(''),
  notes: z.string().optional().default(''),
  idempotencyKey: z.string().optional(),
});

const createOrderSchema = z.object({
  orderType: z.enum(['Dine-In', 'Takeaway', 'Delivery']).optional().default('Dine-In'),
  tableId: z.string().nullable().optional(),
  customerId: z.string().nullable().optional(),
  customerName: z.string().optional().default('Walk-in Guest'),
  customerPhone: z.string().optional().default(''),
  deliveryAddress: z.string().optional().default(''),
  saveCustomer: z.boolean().optional().default(false),
  items: z.array(orderItemInput).min(1),
  discountType: z.enum(['None', 'Percentage', 'Fixed', 'Loyalty']).optional().default('None'),
  discountValue: z.number().min(0).optional().default(0),
  loyaltyPointsRedeemed: z.number().min(0).optional().default(0),
  payments: z.array(paymentInput).optional().default([]),
  allowNegativeStock: z.boolean().optional().default(false),
  notes: z.string().optional().default(''),
});

// Kitchen Display endpoint (intentionally strips financial amounts/costs for kitchen staff)
router.get('/kitchen', requirePermission('kitchen:view'), async (_req, res, next) => {
  try {
    const orders = await Order.find({
      status: { $in: ['Pending', 'Confirmed', 'Preparing', 'Prepared to Serve'] },
    })
      .select(
        'orderNumber orderType tableName customerName items.name items.qty items.variantName items.addOns items.modifiers items.specialInstructions status prepStartedAt readyAt createdAt notes'
      )
      .sort({ createdAt: 1 })
      .lean();
    res.json({ success: true, orders });
  } catch (err) {
    next(err);
  }
});

// Payment transactions list
router.get('/transactions', requirePermission('orders:view'), async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 25 });
    const filter = {};
    if (req.query.type) filter.type = req.query.type;
    if (req.query.paymentMethod) filter.paymentMethod = req.query.paymentMethod;
    if (req.query.preset || (req.query.startDate && req.query.endDate)) {
      const { start, end } = resolveDateRange(req.query);
      filter.createdAt = { $gte: start, $lte: end };
    }

    const [items, total] = await Promise.all([
      PaymentTransaction.find(filter)
        .populate('orderId', 'orderNumber customerName tableName orderType')
        .populate('processedBy', 'name role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PaymentTransaction.countDocuments(filter),
    ]);

    res.json({
      success: true,
      ...buildPaginatedResponse(items, total, { page, limit }),
    });
  } catch (err) {
    next(err);
  }
});

// List orders with pagination & filters
router.get('/', requirePermission('orders:view'), async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 20 });
    const filter = {};
    if (req.query.status && req.query.status !== 'All') filter.status = req.query.status;
    if (req.query.orderType && req.query.orderType !== 'All') filter.orderType = req.query.orderType;
    if (req.query.paymentStatus && req.query.paymentStatus !== 'All') {
      filter.paymentStatus = req.query.paymentStatus;
    }
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ orderNumber: rx }, { customerName: rx }, { customerPhone: rx }, { tableName: rx }];
    }
    if (req.query.preset || (req.query.startDate && req.query.endDate)) {
      const { start, end } = resolveDateRange(req.query);
      filter.createdAt = { $gte: start, $lte: end };
    }

    const [items, total] = await Promise.all([
      Order.find(filter)
        .populate('createdBy', 'name role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    res.json({
      success: true,
      ...buildPaginatedResponse(items, total, { page, limit }),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requirePermission('orders:view'), async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('createdBy', 'name role')
      .lean();
    if (!order) throw new AppError('Order not found.', 404);
    const transactions = await PaymentTransaction.find({ orderId: order._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, order, transactions });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requirePermission('orders:create', 'pos:access'),
  validateBody(createOrderSchema),
  async (req, res, next) => {
    try {
      const allowNeg =
        Boolean(req.validatedBody.allowNegativeStock) &&
        (req.user.role === 'superadmin' ||
          req.user.permissions.includes('inventory:allow_negative'));

      const order = await createOrder(
        { ...req.validatedBody, allowNegativeStock: allowNeg },
        req.user
      );
      res.status(201).json({ success: true, order });
    } catch (err) {
      next(err);
    }
  }
);

router.put('/:id', requirePermission('orders:update'), async (req, res, next) => {
  try {
    const order = await updateOrderDetails(req.params.id, req.body, req.user);
    res.json({ success: true, order });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/payments',
  requirePermission('orders:payment'),
  validateBody(z.object({
    payments: z.array(paymentInput).min(1),
    allowNegativeStock: z.boolean().optional().default(false),
  })),
  async (req, res, next) => {
    try {
      const allowNeg =
        Boolean(req.validatedBody.allowNegativeStock) &&
        (req.user.role === 'superadmin' ||
          req.user.permissions.includes('inventory:allow_negative'));

      const result = await addOrderPayments(req.params.id, req.validatedBody.payments, {
        actor: req.user,
        allowNegativeStock: allowNeg,
      });
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id/status',
  requirePermission('orders:update', 'kitchen:update'),
  async (req, res, next) => {
    try {
      const status = req.body.status;
      if (!status) throw new AppError('Status is required.', 400);
      const allowNeg =
        Boolean(req.body.allowNegativeStock) &&
        (req.user.role === 'superadmin' ||
          req.user.permissions.includes('inventory:allow_negative'));
      const order = await updateOrderStatus(req.params.id, status, {
        actor: req.user,
        allowNegativeStock: allowNeg,
      });
      res.json({ success: true, order });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/transfer',
  requirePermission('orders:update', 'tables:manage'),
  validateBody(z.object({ targetTableId: z.string().min(1) })),
  async (req, res, next) => {
    try {
      const order = await transferOrderTable(
        req.params.id,
        req.validatedBody.targetTableId,
        req.user
      );
      res.json({ success: true, order });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/cancel',
  requirePermission('orders:cancel'),
  validateBody(z.object({
    reason: z.string().min(2, 'Cancellation reason is required'),
    restoreStock: z.boolean().optional().default(true),
  })),
  async (req, res, next) => {
    try {
      const order = await cancelOrder(req.params.id, {
        ...req.validatedBody,
        actor: req.user,
      });
      res.json({ success: true, order });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/refund',
  requirePermission('orders:refund'),
  validateBody(z.object({
    amount: z.number().positive().optional(),
    paymentMethod: z.string().optional().default('cash'),
    reason: z.string().min(2, 'Refund reason is required'),
    restoreStock: z.boolean().optional().default(false),
  })),
  async (req, res, next) => {
    try {
      const result = await refundOrder(req.params.id, {
        ...req.validatedBody,
        actor: req.user,
      });
      res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
