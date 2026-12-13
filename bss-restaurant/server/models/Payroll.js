import mongoose from 'mongoose';

const salaryPaymentRecordSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: 0.01 },
    paymentMethod: {
      type: String,
      enum: ['cash', 'bank', 'bkash', 'nagad', 'rocket'],
      default: 'cash',
    },
    reference: { type: String, default: '' },
    paidAt: { type: Date, default: Date.now },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    expenseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Expense',
      default: null,
    },
  },
  { _id: true }
);

const payrollSchema = new mongoose.Schema(
  {
    payrollNumber: { type: String, required: true, unique: true },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    periodMonth: { type: String, required: true, index: true }, // YYYY-MM
    payType: {
      type: String,
      enum: ['monthly', 'daily', 'hourly'],
      default: 'monthly',
    },
    workedDays: { type: Number, default: 0, min: 0 },
    workedHours: { type: Number, default: 0, min: 0 },
    overtimeHours: { type: Number, default: 0, min: 0 },
    lateDays: { type: Number, default: 0, min: 0 },

    basicSalary: { type: Number, default: 0, min: 0 },
    allowances: { type: Number, default: 0, min: 0 },
    bonuses: { type: Number, default: 0, min: 0 },
    overtimePay: { type: Number, default: 0, min: 0 },
    deductions: { type: Number, default: 0, min: 0 },
    advanceRecovery: { type: Number, default: 0, min: 0 },
    loanRecovery: { type: Number, default: 0, min: 0 },
    otherRecoveries: { type: Number, default: 0, min: 0 },
    netSalary: { type: Number, required: true, min: 0 },

    paidAmount: { type: Number, default: 0, min: 0 },
    dueAmount: { type: Number, default: 0, min: 0 },
    approvalStatus: {
      type: String,
      enum: ['Draft', 'Pending Approval', 'Approved', 'Rejected'],
      default: 'Draft',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['Unpaid', 'Partial', 'Paid'],
      default: 'Unpaid',
      index: true,
    },
    payments: { type: [salaryPaymentRecordSchema], default: [] },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: { type: Date, default: null },
    notes: { type: String, default: '' },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

payrollSchema.index({ employeeId: 1, periodMonth: 1 }, { unique: true });

const salaryAdvanceSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['Advance', 'Loan'],
      default: 'Advance',
    },
    amount: { type: Number, required: true, min: 1 },
    recoveredAmount: { type: Number, default: 0, min: 0 },
    remainingAmount: { type: Number, required: true, min: 0 },
    monthlyInstallment: { type: Number, default: 0, min: 0 },
    reason: { type: String, default: '' },
    paymentMethod: {
      type: String,
      enum: ['cash', 'bank', 'bkash', 'nagad', 'rocket'],
      default: 'cash',
    },
    status: {
      type: String,
      enum: ['Pending', 'Disbursed', 'Settled', 'Cancelled'],
      default: 'Disbursed',
      index: true,
    },
    disbursedAt: { type: Date, default: Date.now },
    expenseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Expense',
      default: null,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

export const Payroll =
  mongoose.models.Payroll || mongoose.model('Payroll', payrollSchema);

export const SalaryAdvance =
  mongoose.models.SalaryAdvance ||
  mongoose.model('SalaryAdvance', salaryAdvanceSchema);
