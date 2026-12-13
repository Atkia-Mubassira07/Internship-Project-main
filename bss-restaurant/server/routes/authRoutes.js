import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { RolePermission } from '../models/RolePermission.js';
import { DEFAULT_ROLE_PERMISSIONS, ROLES } from '../constants/roles.js';
import { authenticate, signToken } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../middleware/errorHandler.js';
import { recordAuditLog } from '../services/auditService.js';

const router = Router();

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  name: z.string().min(2, 'Full name is required').max(120),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().optional().default(''),
});

const profileSchema = z.object({
  name: z.string().min(2, 'Name is required').max(120),
  email: z.string().email('Valid email is required'),
  phone: z.string().optional().default(''),
  image: z.string().optional().default(''),
});

router.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const email = req.validatedBody.email.trim().toLowerCase();
    const user = await User.findOne({ email }).select('+passwordHash');

    if (!user || !(await user.verifyPassword(req.validatedBody.password))) {
      await recordAuditLog({
        actor: { name: 'Guest', email, role: 'guest' },
        module: 'Authentication',
        action: 'Failed login attempt',
        details: `Failed login for ${email}`,
        ipAddress: req.ip,
      });
      throw new AppError('Invalid email or password.', 401);
    }

    if (!user.isActive) {
      throw new AppError('This account has been deactivated.', 403);
    }

    user.lastLoginAt = new Date();
    await user.save();

    const roleDoc = await RolePermission.findOne({ role: user.role }).lean();
    const permissions =
      roleDoc?.permissions || DEFAULT_ROLE_PERMISSIONS[user.role] || [];

    const token = signToken(user);

    await recordAuditLog({
      actor: user,
      module: 'Authentication',
      action: 'Logged in',
      entityType: 'User',
      entityId: user._id,
      details: `Signed in as ${user.role}`,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone || '',
        image: user.image || '',
        employeeId: user.employeeId ? String(user.employeeId) : null,
        permissions,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const email = req.validatedBody.email.trim().toLowerCase();
    const existing = await User.findOne({ email }).lean();
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const passwordHash = await User.hashPassword(req.validatedBody.password);
    const user = await User.create({
      name: req.validatedBody.name.trim(),
      email,
      passwordHash,
      role: ROLES.CASHIER,
      phone: req.validatedBody.phone || '',
      isActive: true,
    });

    await recordAuditLog({
      actor: user,
      module: 'Authentication',
      action: 'Signed up',
      entityType: 'User',
      entityId: user._id,
      details: `Self-registered account (${user.email})`,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      message: 'Account created! Please sign in to continue.',
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, (req, res) => {
  res.json({ success: true, user: req.user });
});

router.put('/profile', authenticate, validateBody(profileSchema), async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) throw new AppError('User not found.', 404);

    const prev = { name: user.name, email: user.email, phone: user.phone };
    user.name = req.validatedBody.name.trim();
    user.email = req.validatedBody.email.trim().toLowerCase();
    user.phone = req.validatedBody.phone || '';
    if (req.validatedBody.image !== undefined) {
      user.image = req.validatedBody.image;
    }
    await user.save();

    await recordAuditLog({
      actor: req.user,
      module: 'Profile',
      action: 'Updated profile',
      entityType: 'User',
      entityId: user._id,
      details: `Updated profile for ${user.email}`,
      previousValue: prev,
      newValue: { name: user.name, email: user.email, phone: user.phone },
    });

    res.json({
      success: true,
      user: {
        ...req.user,
        name: user.name,
        email: user.email,
        phone: user.phone,
        image: user.image,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
