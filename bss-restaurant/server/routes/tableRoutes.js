import { Router } from 'express';
import { z } from 'zod';
import { Table, Reservation } from '../models/Table.js';
import { Order } from '../models/Order.js';
import { Employee } from '../models/Employee.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import { nextSequence } from '../utils/sequences.js';
import { recordAuditLog } from '../services/auditService.js';

const router = Router();
router.use(authenticate);

const tableSchema = z.object({
  name: z.string().min(1).max(60),
  tableNumber: z.string().optional().default(''),
  seats: z.number().int().min(1).max(100),
  section: z.string().optional().default('Main Hall'),
  image: z.string().optional().default(''),
});

router.get('/', requirePermission('tables:view'), async (_req, res, next) => {
  try {
    const tables = await Table.find({ isActive: true })
      .populate('currentOrderId', 'orderNumber customerName totalAmount status createdAt')
      .sort({ name: 1 })
      .lean();
    res.json({ success: true, tables });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requirePermission('tables:manage'),
  validateBody(tableSchema),
  async (req, res, next) => {
    try {
      const table = await Table.create({
        name: req.validatedBody.name.trim(),
        tableNumber: req.validatedBody.tableNumber || req.validatedBody.name.trim(),
        seats: req.validatedBody.seats,
        section: req.validatedBody.section,
        image: req.validatedBody.image,
      });
      await recordAuditLog({
        actor: req.user,
        module: 'Tables',
        action: 'Added table',
        entityType: 'Table',
        entityId: table._id,
        details: `${table.name} (${table.seats} seats)`,
      });
      res.status(201).json({ success: true, table });
    } catch (err) {
      next(err);
    }
  }
);

router.put('/:id', requirePermission('tables:manage'), async (req, res, next) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) throw new AppError('Table not found.', 404);
    if (req.body.name !== undefined) table.name = String(req.body.name).trim();
    if (req.body.seats !== undefined) table.seats = Number(req.body.seats);
    if (req.body.section !== undefined) table.section = req.body.section;
    if (req.body.status !== undefined && !table.currentOrderId) {
      table.status = req.body.status;
    }
    if (req.body.image !== undefined) table.image = req.body.image;
    await table.save();
    res.json({ success: true, table });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/assign', requirePermission('tables:manage'), async (req, res, next) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) throw new AppError('Table not found.', 404);

    const prevStaff = table.assignedEmployee;
    if (!req.body.employeeId) {
      table.assignedEmployeeId = null;
      table.assignedEmployee = 'Unassigned';
    } else {
      const emp = await Employee.findById(req.body.employeeId).lean();
      if (!emp) throw new AppError('Employee not found.', 404);
      table.assignedEmployeeId = emp._id;
      table.assignedEmployee = emp.name;
    }
    await table.save();

    await recordAuditLog({
      actor: req.user,
      module: 'Tables',
      action: 'Changed table staff',
      entityType: 'Table',
      entityId: table._id,
      details: `${table.name}: ${prevStaff} → ${table.assignedEmployee}`,
    });
    res.json({ success: true, table });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/history', requirePermission('tables:view'), async (req, res, next) => {
  try {
    const orders = await Order.find({ tableId: req.params.id })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    res.json({ success: true, orders });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('tables:manage'), async (req, res, next) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) throw new AppError('Table not found.', 404);
    if (table.currentOrderId) {
      throw new AppError('Cannot remove a table with an active order.', 409);
    }
    table.isActive = false;
    await table.save();

    await recordAuditLog({
      actor: req.user,
      module: 'Tables',
      action: 'Deactivated table',
      entityType: 'Table',
      entityId: table._id,
      details: `${table.name} (${table.seats} seats)`,
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// Reservations
router.get('/reservations/list', requirePermission('tables:view'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'All') filter.status = req.query.status;
    const reservations = await Reservation.find(filter)
      .populate('tableId', 'name seats section')
      .sort({ reservedFor: 1 })
      .lean();
    res.json({ success: true, reservations });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/reservations',
  requirePermission('tables:reserve'),
  validateBody(z.object({
    tableId: z.string().min(1),
    customerName: z.string().min(2),
    customerPhone: z.string().min(6),
    guestCount: z.number().int().min(1),
    reservedFor: z.string().min(1),
    durationMinutes: z.number().int().min(15).optional().default(90),
    notes: z.string().optional().default(''),
  })),
  async (req, res, next) => {
    try {
      const table = await Table.findById(req.validatedBody.tableId);
      if (!table || !table.isActive) throw new AppError('Table not found.', 404);

      const reservationNumber = await nextSequence('reservation', 'RES', 100);
      const reservation = await Reservation.create({
        reservationNumber,
        ...req.validatedBody,
        reservedFor: new Date(req.validatedBody.reservedFor),
        createdBy: req.user._id,
      });

      if (table.status === 'Available') {
        table.status = 'Reserved';
        await table.save();
      }

      await recordAuditLog({
        actor: req.user,
        module: 'Tables',
        action: 'Created reservation',
        entityType: 'Reservation',
        entityId: reservation._id,
        details: `${reservationNumber} for ${reservation.customerName} at ${table.name}`,
      });

      res.status(201).json({ success: true, reservation });
    } catch (err) {
      next(err);
    }
  }
);

router.patch('/reservations/:id/status', requirePermission('tables:reserve'), async (req, res, next) => {
  try {
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) throw new AppError('Reservation not found.', 404);
    const nextStatus = req.body.status;
    reservation.status = nextStatus;
    await reservation.save();

    const table = await Table.findById(reservation.tableId);
    if (table && !table.currentOrderId) {
      if (['Cancelled', 'Completed', 'No-Show'].includes(nextStatus)) {
        table.status = 'Available';
      } else if (nextStatus === 'Seated') {
        table.status = 'Occupied';
      }
      await table.save();
    }

    res.json({ success: true, reservation });
  } catch (err) {
    next(err);
  }
});

export default router;
