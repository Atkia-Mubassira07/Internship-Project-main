import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { RolePermission } from '../models/RolePermission.js';
import { AuditLog, Notification } from '../models/Notification.js';
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, ROLE_LABELS, ROLES } from '../constants/roles.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validateBody } from '../middleware/validate.js';
import { uploadMiddleware } from '../middleware/upload.js';
import { AppError } from '../middleware/errorHandler.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';
import { getOrCreateSettings } from '../services/settingsService.js';
import { syncSystemNotifications } from '../services/notificationService.js';
import { recordAuditLog } from '../services/auditService.js';

const router = Router();
router.use(authenticate);

// File upload endpoint
router.post('/upload', uploadMiddleware.single('file'), (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('No file uploaded.', 400);
    }
    const url = `/uploads/${req.file.filename}`;
    res.status(201).json({
      success: true,
      url,
      filename: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
    });
  } catch (err) {
    next(err);
  }
});

// Settings
router.get('/settings', async (_req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    res.json({ success: true, settings });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/settings',
  requirePermission('settings:manage'),
  async (req, res, next) => {
    try {
      const settings = await getOrCreateSettings();
      const prev = settings.toObject();
      const allowedFields = [
        'restaurantName',
        'address',
        'phone',
        'email',
        'binNumber',
        'vatRate',
        'serviceChargeRate',
        'vatInclusive',
        'paymentMethods',
        'payrollPolicy',
        'alertsConfig',
        'loyaltyConfig',
      ];
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          settings[field] = req.body[field];
        }
      }
      await settings.save();

      await recordAuditLog({
        actor: req.user,
        module: 'Settings',
        action: 'Updated system settings',
        entityType: 'Settings',
        entityId: settings._id,
        details: `Updated restaurant & policy settings (VAT: ${settings.vatRate}%)`,
        previousValue: { vatRate: prev.vatRate, serviceChargeRate: prev.serviceChargeRate },
        newValue: { vatRate: settings.vatRate, serviceChargeRate: settings.serviceChargeRate },
      });

      res.json({ success: true, settings });
    } catch (err) {
      next(err);
    }
  }
);

// Users
const createUserSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(Object.values(ROLES)),
  phone: z.string().optional().default(''),
  employeeId: z.string().nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

router.get('/users', requirePermission('users:manage'), async (_req, res, next) => {
  try {
    const users = await User.find()
      .populate('employeeId', 'name employeeCode position')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, users });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/users',
  requirePermission('users:manage'),
  validateBody(createUserSchema),
  async (req, res, next) => {
    try {
      const email = req.validatedBody.email.trim().toLowerCase();
      const existing = await User.findOne({ email }).lean();
      if (existing) throw new AppError('Email already registered.', 409);

      const passwordHash = await User.hashPassword(req.validatedBody.password);
      const user = await User.create({
        name: req.validatedBody.name.trim(),
        email,
        passwordHash,
        role: req.validatedBody.role,
        phone: req.validatedBody.phone,
        employeeId: req.validatedBody.employeeId || null,
        isActive: req.validatedBody.isActive,
      });

      await recordAuditLog({
        actor: req.user,
        module: 'Users',
        action: 'Created user',
        entityType: 'User',
        entityId: user._id,
        details: `Created user ${user.email} (${user.role})`,
        newValue: { email: user.email, role: user.role },
      });

      res.status(201).json({ success: true, user });
    } catch (err) {
      next(err);
    }
  }
);

router.put('/users/:id', requirePermission('users:manage'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError('User not found.', 404);

    const prev = { role: user.role, isActive: user.isActive, name: user.name };
    if (req.body.name !== undefined) user.name = String(req.body.name).trim();
    if (req.body.role !== undefined && Object.values(ROLES).includes(req.body.role)) {
      user.role = req.body.role;
    }
    if (req.body.phone !== undefined) user.phone = req.body.phone;
    if (req.body.isActive !== undefined) user.isActive = Boolean(req.body.isActive);
    if (req.body.employeeId !== undefined) user.employeeId = req.body.employeeId || null;
    if (req.body.password && String(req.body.password).length >= 6) {
      user.passwordHash = await User.hashPassword(req.body.password);
    }
    await user.save();

    await recordAuditLog({
      actor: req.user,
      module: 'Users',
      action: 'Updated user',
      entityType: 'User',
      entityId: user._id,
      details: `Updated user ${user.email}`,
      previousValue: prev,
      newValue: { role: user.role, isActive: user.isActive, name: user.name },
    });

    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
});

// Roles & Permissions
router.get('/roles', requirePermission('roles:manage', 'users:manage'), async (_req, res, next) => {
  try {
    const dbRoles = await RolePermission.find().lean();
    const map = new Map(dbRoles.map((r) => [r.role, r]));
    const roles = Object.values(ROLES).map((role) => ({
      role,
      label: map.get(role)?.label || ROLE_LABELS[role],
      permissions: map.get(role)?.permissions || DEFAULT_ROLE_PERMISSIONS[role] || [],
      description: map.get(role)?.description || '',
    }));
    res.json({ success: true, roles, allPermissions: ALL_PERMISSIONS });
  } catch (err) {
    next(err);
  }
});

router.put('/roles/:role', requirePermission('roles:manage'), async (req, res, next) => {
  try {
    const role = req.params.role;
    if (!Object.values(ROLES).includes(role)) {
      throw new AppError('Invalid role name.', 400);
    }
    if (role === ROLES.SUPER_ADMIN) {
      throw new AppError('Super Admin permissions cannot be restricted.', 400);
    }

    const permissions = Array.isArray(req.body.permissions)
      ? req.body.permissions.filter((p) => ALL_PERMISSIONS.includes(p))
      : [];

    const existing = await RolePermission.findOne({ role }).lean();
    const updated = await RolePermission.findOneAndUpdate(
      { role },
      {
        $set: {
          role,
          label: req.body.label || ROLE_LABELS[role],
          permissions,
          description: req.body.description || '',
        },
      },
      { upsert: true, new: true }
    );

    await recordAuditLog({
      actor: req.user,
      module: 'Roles',
      action: 'Updated role permissions',
      entityType: 'RolePermission',
      entityId: role,
      details: `Updated permissions for ${ROLE_LABELS[role]} (${permissions.length} permissions)`,
      previousValue: existing?.permissions || DEFAULT_ROLE_PERMISSIONS[role],
      newValue: permissions,
    });

    res.json({ success: true, role: updated });
  } catch (err) {
    next(err);
  }
});

// Notifications
router.get(
  '/notifications',
  requirePermission('notifications:view'),
  async (req, res, next) => {
    try {
      await syncSystemNotifications();
      const filter = { isResolved: false };
      if (req.user.role !== ROLES.SUPER_ADMIN) {
        filter.$or = [
          { targetRoles: { $size: 0 } },
          { targetRoles: req.user.role },
        ];
      }
      const notifications = await Notification.find(filter)
        .sort({ severity: 1, updatedAt: -1 })
        .limit(50)
        .lean();

      const mapped = notifications.map((n) => ({
        ...n,
        isRead: (n.readBy || []).some((id) => String(id) === req.user.id),
      }));

      res.json({
        success: true,
        notifications: mapped,
        unreadCount: mapped.filter((n) => !n.isRead).length,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/notifications/:id/read',
  requirePermission('notifications:view'),
  async (req, res, next) => {
    try {
      await Notification.findByIdAndUpdate(req.params.id, {
        $addToSet: { readBy: req.user._id },
      });
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/notifications/read-all',
  requirePermission('notifications:view'),
  async (req, res, next) => {
    try {
      await Notification.updateMany(
        { isResolved: false },
        { $addToSet: { readBy: req.user._id } }
      );
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

// Audit logs
router.get('/audit-logs', requirePermission('audit:view'), async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 25 });
    const filter = {};
    if (req.query.module && req.query.module !== 'All') {
      filter.module = req.query.module;
    }
    if (req.query.actor && req.query.actor !== 'All') {
      filter.actorEmail = req.query.actor;
    }
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ action: rx }, { details: rx }, { actorName: rx }, { module: rx }];
    }
    if (req.query.startDate && req.query.endDate) {
      filter.createdAt = {
        $gte: new Date(`${req.query.startDate}T00:00:00.000+06:00`),
        $lte: new Date(`${req.query.endDate}T23:59:59.999+06:00`),
      };
    }

    const [items, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      AuditLog.countDocuments(filter),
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
