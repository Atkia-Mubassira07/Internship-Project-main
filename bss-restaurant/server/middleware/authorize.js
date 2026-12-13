import { ROLES } from '../constants/roles.js';

export function requirePermission(...requiredPermissions) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (req.user.role === ROLES.SUPER_ADMIN) {
      return next();
    }

    const userPerms = new Set(req.user.permissions || []);
    const hasAny = requiredPermissions.some((perm) => userPerms.has(perm));

    if (!hasAny) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Missing required permission: ${requiredPermissions.join(' or ')}`,
      });
    }

    next();
  };
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to perform this action.',
      });
    }
    next();
  };
}
