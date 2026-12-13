import { AuditLog } from '../models/Notification.js';

export async function recordAuditLog({
  actor = null,
  module,
  action,
  entityType = '',
  entityId = '',
  details = '',
  previousValue = null,
  newValue = null,
  ipAddress = '',
  session = null,
}) {
  const payload = {
    actorId: actor?._id || actor?.id || null,
    actorName: actor?.name || 'System',
    actorEmail: actor?.email || '',
    actorRole: actor?.role || 'system',
    module,
    action,
    entityType,
    entityId: entityId ? String(entityId) : '',
    details,
    previousValue,
    newValue,
    ipAddress,
  };

  if (session) {
    await AuditLog.create([payload], { session });
  } else {
    await AuditLog.create(payload);
  }
}
