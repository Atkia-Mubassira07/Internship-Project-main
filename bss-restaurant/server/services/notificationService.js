import { Notification } from '../models/Notification.js';
import { Ingredient } from '../models/Ingredient.js';
import { Supplier } from '../models/Supplier.js';
import { Payroll } from '../models/Payroll.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { Expense } from '../models/Expense.js';
import { LeaveRequest } from '../models/LeaveRequest.js';
import { Order } from '../models/Order.js';
import { getOrCreateSettings } from './settingsService.js';
import { toDhakaDateString } from '../utils/dateRange.js';

async function upsertNotification({
  dedupeKey,
  type,
  severity,
  title,
  message,
  module,
  referenceId = '',
  targetRoles = [],
}) {
  await Notification.findOneAndUpdate(
    { dedupeKey },
    {
      $set: {
        type,
        severity,
        title,
        message,
        module,
        referenceId: String(referenceId),
        targetRoles,
        isResolved: false,
      },
    },
    { upsert: true, new: true }
  );
}

/**
 * Evaluates live operational conditions and generates deduplicated actionable notifications.
 */
export async function syncSystemNotifications() {
  const settings = await getOrCreateSettings();
  const now = new Date();
  const expiryCutoff = new Date(
    now.getTime() + (settings.alertsConfig?.expiryWarningDays || 7) * 86400000
  );
  const delayedCutoff = new Date(
    now.getTime() - (settings.alertsConfig?.delayedOrderMinutes || 20) * 60000
  );

  // 1. Low stock ingredients
  const lowStockItems = await Ingredient.find({
    isActive: true,
    $expr: { $lte: ['$currentStock', '$minimumStock'] },
  }).lean();

  const activeLowKeys = new Set();
  for (const item of lowStockItems) {
    const key = `low_stock:${item._id}`;
    activeLowKeys.add(key);
    await upsertNotification({
      dedupeKey: key,
      type: 'low_stock',
      severity: item.currentStock <= 0 ? 'critical' : 'warning',
      title: `Low Stock: ${item.name}`,
      message: `${item.name} is at ${item.currentStock} ${item.unit} (min: ${item.minimumStock} ${item.unit}).`,
      module: 'Inventory',
      referenceId: item._id,
      targetRoles: ['superadmin', 'manager', 'inventory_manager'],
    });
  }
  await Notification.updateMany(
    { type: 'low_stock', isResolved: false, dedupeKey: { $nin: [...activeLowKeys] } },
    { $set: { isResolved: true } }
  );

  // 2. Expiring ingredients
  const expiringItems = await Ingredient.find({
    isActive: true,
    currentStock: { $gt: 0 },
    expiryDate: { $ne: null, $lte: expiryCutoff },
  }).lean();

  const activeExpiryKeys = new Set();
  for (const item of expiringItems) {
    const key = `expiring:${item._id}`;
    activeExpiryKeys.add(key);
    const expired = new Date(item.expiryDate) <= now;
    await upsertNotification({
      dedupeKey: key,
      type: 'expiring_ingredient',
      severity: expired ? 'critical' : 'warning',
      title: expired ? `Expired Ingredient: ${item.name}` : `Expiring Soon: ${item.name}`,
      message: `${item.name} (${item.currentStock} ${item.unit}) ${expired ? 'expired on' : 'expires on'} ${toDhakaDateString(item.expiryDate)}.`,
      module: 'Inventory',
      referenceId: item._id,
      targetRoles: ['superadmin', 'manager', 'inventory_manager', 'kitchen'],
    });
  }
  await Notification.updateMany(
    { type: 'expiring_ingredient', isResolved: false, dedupeKey: { $nin: [...activeExpiryKeys] } },
    { $set: { isResolved: true } }
  );

  // 3. Pending supplier payments
  const suppliersWithDue = await Supplier.find({
    isActive: true,
    outstandingBalance: { $gt: 0 },
  }).lean();
  const activeSupplierKeys = new Set();
  for (const sup of suppliersWithDue) {
    const key = `supplier_due:${sup._id}`;
    activeSupplierKeys.add(key);
    await upsertNotification({
      dedupeKey: key,
      type: 'pending_supplier_payment',
      severity: 'warning',
      title: `Supplier Balance Due: ${sup.name}`,
      message: `Outstanding payable balance of ৳${sup.outstandingBalance.toFixed(2)} for ${sup.name}.`,
      module: 'Suppliers',
      referenceId: sup._id,
      targetRoles: ['superadmin', 'manager', 'accountant'],
    });
  }
  await Notification.updateMany(
    { type: 'pending_supplier_payment', isResolved: false, dedupeKey: { $nin: [...activeSupplierKeys] } },
    { $set: { isResolved: true } }
  );

  // 4. Unpaid salaries
  const unpaidPayrolls = await Payroll.find({
    paymentStatus: { $in: ['Unpaid', 'Partial'] },
    approvalStatus: { $ne: 'Rejected' },
  }).countDocuments();
  if (unpaidPayrolls > 0) {
    await upsertNotification({
      dedupeKey: 'unpaid_salaries:summary',
      type: 'unpaid_salary',
      severity: 'warning',
      title: 'Unpaid Salary Liabilities',
      message: `${unpaidPayrolls} payroll record(s) have pending salary payments.`,
      module: 'Payroll',
      targetRoles: ['superadmin', 'accountant', 'hr_manager'],
    });
  } else {
    await Notification.updateMany(
      { dedupeKey: 'unpaid_salaries:summary', isResolved: false },
      { $set: { isResolved: true } }
    );
  }

  // 5. Pending approvals (Purchase Orders, Expenses, Leaves, Payroll)
  const [pendingPOs, pendingExpenses, pendingLeaves, pendingPayrolls] = await Promise.all([
    PurchaseOrder.countDocuments({ status: 'Pending Approval' }),
    Expense.countDocuments({ approvalStatus: 'Pending' }),
    LeaveRequest.countDocuments({ status: 'Pending' }),
    Payroll.countDocuments({ approvalStatus: 'Pending Approval' }),
  ]);
  const totalApprovals = pendingPOs + pendingExpenses + pendingLeaves + pendingPayrolls;
  if (totalApprovals > 0) {
    await upsertNotification({
      dedupeKey: 'pending_approvals:summary',
      type: 'pending_approval',
      severity: 'info',
      title: `${totalApprovals} Pending Approval(s)`,
      message: `Pending: ${pendingPOs} PO(s), ${pendingExpenses} Expense(s), ${pendingLeaves} Leave(s), ${pendingPayrolls} Payroll(s).`,
      module: 'Approvals',
      targetRoles: ['superadmin', 'manager', 'accountant', 'hr_manager'],
    });
  } else {
    await Notification.updateMany(
      { dedupeKey: 'pending_approvals:summary', isResolved: false },
      { $set: { isResolved: true } }
    );
  }

  // 6. Delayed kitchen orders
  const delayedOrders = await Order.find({
    status: { $in: ['Pending', 'Confirmed', 'Preparing'] },
    createdAt: { $lte: delayedCutoff },
  })
    .select('orderNumber status createdAt')
    .lean();
  const activeDelayedKeys = new Set();
  for (const ord of delayedOrders) {
    const key = `delayed_order:${ord._id}`;
    activeDelayedKeys.add(key);
    await upsertNotification({
      dedupeKey: key,
      type: 'delayed_order',
      severity: 'critical',
      title: `Delayed Kitchen Order: ${ord.orderNumber}`,
      message: `Order ${ord.orderNumber} has been in ${ord.status} status past target prep time.`,
      module: 'Kitchen',
      referenceId: ord._id,
      targetRoles: ['superadmin', 'manager', 'kitchen'],
    });
  }
  await Notification.updateMany(
    { type: 'delayed_order', isResolved: false, dedupeKey: { $nin: [...activeDelayedKeys] } },
    { $set: { isResolved: true } }
  );

  // 7. Upcoming approved leaves (next 3 days)
  const todayStr = toDhakaDateString(now);
  const threeDaysStr = toDhakaDateString(new Date(now.getTime() + 3 * 86400000));
  const upcomingLeaves = await LeaveRequest.find({
    status: 'Approved',
    startDate: { $gte: todayStr, $lte: threeDaysStr },
  })
    .populate('employeeId', 'name')
    .lean();
  const activeLeaveKeys = new Set();
  for (const lv of upcomingLeaves) {
    const key = `upcoming_leave:${lv._id}`;
    activeLeaveKeys.add(key);
    await upsertNotification({
      dedupeKey: key,
      type: 'upcoming_leave',
      severity: 'info',
      title: `Upcoming Leave: ${lv.employeeId?.name || 'Employee'}`,
      message: `${lv.leaveType} leave starts ${lv.startDate} (${lv.days} day(s)).`,
      module: 'Attendance',
      referenceId: lv._id,
      targetRoles: ['superadmin', 'manager', 'hr_manager'],
    });
  }
  await Notification.updateMany(
    { type: 'upcoming_leave', isResolved: false, dedupeKey: { $nin: [...activeLeaveKeys] } },
    { $set: { isResolved: true } }
  );
}
