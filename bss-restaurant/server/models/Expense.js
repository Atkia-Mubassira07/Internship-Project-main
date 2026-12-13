import mongoose from 'mongoose';
import { EXPENSE_CATEGORIES } from '../constants/defaults.js';

const expenseSchema = new mongoose.Schema(
  {
    expenseNumber: { type: String, required: true, unique: true },
    category: {
      type: String,
      required: true,
      enum: EXPENSE_CATEGORIES,
      index: true,
    },
    description: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    date: { type: Date, required: true, default: Date.now, index: true },
    paymentMethod: {
      type: String,
      default: 'cash',
      trim: true,
    },
    vendorOrRecipient: { type: String, default: '', trim: true },
    attachmentUrl: { type: String, default: '' },
    approvalStatus: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected'],
      default: 'Approved',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['Unpaid', 'Paid', 'Cancelled'],
      default: 'Paid',
      index: true,
    },
    paidAt: { type: Date, default: null },
    sourceType: {
      type: String,
      enum: ['manual', 'recurring', 'payroll', 'salary_advance', 'supplier_payment'],
      default: 'manual',
      index: true,
    },
    sourceRefId: { type: String, default: '', index: true },
    recurringExpenseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RecurringExpense',
      default: null,
    },
    periodKey: { type: String, default: '' }, // e.g. YYYY-MM for recurring deduplication
    isOperatingExpense: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

expenseSchema.index({ date: -1, category: 1 });
expenseSchema.index(
  { recurringExpenseId: 1, periodKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      recurringExpenseId: { $type: 'objectId' },
      periodKey: { $gt: '' },
    },
  }
);

const recurringExpenseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: EXPENSE_CATEGORIES,
    },
    description: { type: String, default: '' },
    amount: { type: Number, required: true, min: 0.01 },
    frequency: {
      type: String,
      enum: ['monthly', 'weekly'],
      default: 'monthly',
    },
    dayOfMonth: { type: Number, default: 1, min: 1, max: 28 },
    paymentMethod: { type: String, default: 'bank' },
    vendorOrRecipient: { type: String, default: '' },
    autoMarkPaid: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
    lastGeneratedPeriod: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const Expense =
  mongoose.models.Expense || mongoose.model('Expense', expenseSchema);

export const RecurringExpense =
  mongoose.models.RecurringExpense ||
  mongoose.model('RecurringExpense', recurringExpenseSchema);
