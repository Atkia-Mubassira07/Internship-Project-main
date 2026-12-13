import { Expense, RecurringExpense } from '../models/Expense.js';
import { AppError } from '../middleware/errorHandler.js';
import { nextSequence } from '../utils/sequences.js';
import { roundMoney } from '../utils/validators.js';
import { toDhakaDateString } from '../utils/dateRange.js';
import { recordAuditLog } from './auditService.js';

export async function createExpense(data, actor) {
  const expenseNumber = await nextSequence('expense', 'EXP', 1000);
  const amount = roundMoney(Number(data.amount) || 0);
  if (amount <= 0) throw new AppError('Expense amount must be greater than zero.', 400);

  const isPaid = (data.paymentStatus || 'Paid') === 'Paid';
  const expense = await Expense.create({
    expenseNumber,
    category: data.category,
    description: data.description,
    amount,
    date: data.date ? new Date(data.date) : new Date(),
    paymentMethod: data.paymentMethod || 'cash',
    vendorOrRecipient: data.vendorOrRecipient || '',
    attachmentUrl: data.attachmentUrl || '',
    approvalStatus: data.approvalStatus || 'Approved',
    paymentStatus: data.paymentStatus || 'Paid',
    paidAt: isPaid ? new Date(data.date || Date.now()) : null,
    sourceType: 'manual',
    isOperatingExpense: true,
    createdBy: actor?._id || actor?.id || null,
    approvedBy:
      (data.approvalStatus || 'Approved') === 'Approved'
        ? actor?._id || actor?.id || null
        : null,
    notes: data.notes || '',
  });

  await recordAuditLog({
    actor,
    module: 'Expenses',
    action: 'Added expense',
    entityType: 'Expense',
    entityId: expense._id,
    details: `${expense.expenseNumber}: ${expense.category} — ৳${expense.amount.toFixed(2)}`,
    newValue: {
      category: expense.category,
      amount: expense.amount,
      paymentStatus: expense.paymentStatus,
    },
  });

  return expense;
}

export async function updateExpenseStatus(expenseId, { approvalStatus, paymentStatus }, actor) {
  const expense = await Expense.findById(expenseId);
  if (!expense) throw new AppError('Expense not found.', 404);

  const prev = {
    approvalStatus: expense.approvalStatus,
    paymentStatus: expense.paymentStatus,
  };

  if (approvalStatus) {
    expense.approvalStatus = approvalStatus;
    if (approvalStatus === 'Approved') {
      expense.approvedBy = actor._id || actor.id;
    }
  }
  if (paymentStatus) {
    expense.paymentStatus = paymentStatus;
    if (paymentStatus === 'Paid' && !expense.paidAt) {
      expense.paidAt = new Date();
    }
  }

  await expense.save();

  await recordAuditLog({
    actor,
    module: 'Expenses',
    action: 'Updated expense status',
    entityType: 'Expense',
    entityId: expense._id,
    details: `${expense.expenseNumber}: ${prev.approvalStatus}/${prev.paymentStatus} → ${expense.approvalStatus}/${expense.paymentStatus}`,
    previousValue: prev,
    newValue: {
      approvalStatus: expense.approvalStatus,
      paymentStatus: expense.paymentStatus,
    },
  });

  return expense;
}

/**
 * Generates scheduled expense records for active RecurringExpense templates
 * for the current period (e.g. YYYY-MM) without creating duplicate payments.
 */
export async function generateDueRecurringExpenses(actor = null, referenceDate = new Date()) {
  const todayStr = toDhakaDateString(referenceDate);
  const currentMonth = todayStr.slice(0, 7); // YYYY-MM
  const dayOfMonth = Number(todayStr.slice(8, 10));

  const templates = await RecurringExpense.find({ isActive: true }).lean();
  const generated = [];

  for (const tpl of templates) {
    const periodKey =
      tpl.frequency === 'monthly'
        ? currentMonth
        : `${todayStr.slice(0, 7)}-W${Math.ceil(dayOfMonth / 7)}`;

    if (tpl.frequency === 'monthly' && dayOfMonth < (tpl.dayOfMonth || 1)) {
      continue;
    }

    const existing = await Expense.findOne({
      recurringExpenseId: tpl._id,
      periodKey,
    }).lean();

    if (existing) continue;

    const expenseNumber = await nextSequence('expense', 'EXP', 1000);
    const created = await Expense.create({
      expenseNumber,
      category: tpl.category,
      description: `${tpl.title} (${periodKey})${tpl.description ? ` — ${tpl.description}` : ''}`,
      amount: tpl.amount,
      date: new Date(`${todayStr}T09:00:00.000+06:00`),
      paymentMethod: tpl.paymentMethod || 'bank',
      vendorOrRecipient: tpl.vendorOrRecipient || '',
      approvalStatus: 'Approved',
      paymentStatus: tpl.autoMarkPaid ? 'Paid' : 'Unpaid',
      paidAt: tpl.autoMarkPaid ? new Date() : null,
      sourceType: 'recurring',
      recurringExpenseId: tpl._id,
      periodKey,
      isOperatingExpense: true,
      createdBy: actor?._id || actor?.id || tpl.createdBy || null,
    });

    await RecurringExpense.findByIdAndUpdate(tpl._id, {
      $set: { lastGeneratedPeriod: periodKey },
    });

    generated.push(created);
  }

  return generated;
}
