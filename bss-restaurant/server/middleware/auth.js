import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { RolePermission } from '../models/RolePermission.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../constants/roles.js';

export function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in.',
      });
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.sub).lean();

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Session invalid or account disabled.',
      });
    }

    const roleDoc = await RolePermission.findOne({ role: user.role }).lean();
    const permissions =
      roleDoc?.permissions || DEFAULT_ROLE_PERMISSIONS[user.role] || [];

    req.user = {
      id: String(user._id),
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone || '',
      image: user.image || '',
      employeeId: user.employeeId ? String(user.employeeId) : null,
      permissions,
    };

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired authentication token.',
      });
    }
    next(error);
  }
}
