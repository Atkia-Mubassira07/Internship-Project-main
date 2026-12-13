import mongoose from 'mongoose';
import { ROLES, ALL_PERMISSIONS } from '../constants/roles.js';

const rolePermissionSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      required: true,
      unique: true,
      enum: Object.values(ROLES),
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    permissions: {
      type: [String],
      default: [],
      validate: {
        validator: (perms) => perms.every((p) => ALL_PERMISSIONS.includes(p)),
        message: 'Invalid permission key provided',
      },
    },
    description: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

export const RolePermission =
  mongoose.models.RolePermission ||
  mongoose.model('RolePermission', rolePermissionSchema);
