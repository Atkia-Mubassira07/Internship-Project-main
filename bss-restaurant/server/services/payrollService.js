import { Payroll, SalaryAdvance } from '../models/Payroll.js';
import { Employee } from '../models/Employee.js';
import { Attendance } from '../models/Attendance.js';
import { Expense } from '../models/Expense.js';
import { withTransaction } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';
import { nextSequence } from '../utils/sequences.js';
import { roundMoney } from '../utils/validators.js';
import { getOrCreateSettings } from './settingsService.js';
import { recordAuditLog } from './auditService.js';

export function computeNetSalary({
  basicSalary = 0,
  allowances = 0,
  bonuses = 0,
  overtimePay = 0,
  deductions = 0,
  advanceRecovery = 0,
  loanRecovery = 0,
  otherRecoveries = 0,
}) {
  const gross =
    Number(basicSalary) +
    Number(allowances) +
    Number(bonuses) +
    Number(overtimePay);
  const totalDeduct =
    Number(deductions) +
    Number(advanceRecovery) +
    Number(loanRecovery) +
    Number(otherRecoveries);
  return roundMoney(Math.max(0, gross - totalDeduct));
}

export async function generateMonthlyPayroll({ periodMonth, employeeIds = null, bonusesByEmployee = {}, actor }) {
  if (!/^\d{4}-\d{2}$/.test(periodMonth || '')) {
    throw new AppError('periodMonth must be in YYYY-MM format.', 400);
  }

  const settings = await getOrCreateSettings();
  const policy = settings.payrollPolicy || {};
  const empFilter = { employmentStatus: { $in: ['Active', 'Probation', 'On Leave'] } };
  if (Array.isArray(employeeIds) && employeeIds.length > 0) {
    empFilter._id = { $in: employeeIds };
  }

  const employees = await Employee.find(empFilter).lean();
  const createdOrUpdated = [];

  for (const emp of employees) {
    const existing = await Payroll.findOne({ employeeId: emp._id, periodMonth });
    if (existing && existing.paymentStatus !== 'Unpaid') {
      createdOrUpdated.push(existing);
      continue;
    }

    const attendances = await Attendance.find({
      employeeId: emp._id,
      date: { $regex: `^${periodMonth}-` },
    }).lean();

    const workedDays = attendances.filter((a) =>
      ['Present', 'Late', 'Half Day', 'On Leave'].includes(a.status)
    ).length;
    const halfDays = attendances.filter((a) => a.status === 'Half Day').length;
    const effectiveWorkedDays = Math.max(0, workedDays - halfDays * 0.5);
    const lateDays = attendances.filter((a) => a.status === 'Late').length;
    const workedMinutes = attendances.reduce((s, a) => s + (a.workedMinutes || 0), 0);
    const overtimeMinutes = attendances.reduce((s, a) => s + (a.overtimeMinutes || 0), 0);
    const workedHours = roundMoney(workedMinutes / 60);
    const overtimeHours = roundMoney(overtimeMinutes / 60);

    const sal = emp.salaryStructure || {};
    const payType = sal.payType || 'monthly';
    let basicSalary = Number(sal.basicSalary) || 0;
    if (payType === 'daily') {
      basicSalary = roundMoney((Number(sal.dailyRate) || 0) * effectiveWorkedDays);
    } else if (payType === 'hourly') {
      basicSalary = roundMoney((Number(sal.hourlyRate) || 0) * workedHours);
    }

    const allowances = roundMoney(
      (sal.houseRentAllowance || 0) +
        (sal.medicalAllowance || 0) +
        (sal.transportAllowance || 0) +
        (sal.foodAllowance || 0) +
        (sal.otherAllowances || 0)
    );

    const hourlyBaseRate =
      payType === 'hourly'
        ? Number(sal.hourlyRate) || 0
        : payType === 'daily'
          ? (Number(sal.dailyRate) || 0) / (policy.standardDailyHours || 8)
          : basicSalary /
            ((policy.standardMonthlyDays || 26) * (policy.standardDailyHours || 8));

    const overtimePay = roundMoney(
      overtimeHours * hourlyBaseRate * (policy.overtimeRateMultiplier || 1.5)
    );

    const bonuses = roundMoney(Number(bonusesByEmployee[String(emp._id)]) || 0);
    const latePenalty = roundMoney(lateDays * (policy.latePenaltyPerDay || 0));
    const taxDeduction = roundMoney(
      ((basicSalary + allowances) * (policy.taxDeductionRate || 0)) / 100
    );
    const deductions = roundMoney((sal.fixedDeductions || 0) + latePenalty + taxDeduction);

    // Check active salary advances/loans
    const activeAdvances = await SalaryAdvance.find({
      employeeId: emp._id,
      status: 'Disbursed',
      remainingAmount: { $gt: 0 },
    }).lean();

    let advanceRecovery = 0;
    let loanRecovery = 0;
    for (const adv of activeAdvances) {
      const installment =
        adv.monthlyInstallment > 0
          ? Math.min(adv.remainingAmount, adv.monthlyInstallment)
          : adv.remainingAmount;
      if (adv.type === 'Loan') {
        loanRecovery = roundMoney(loanRecovery + installment);
      } else {
        advanceRecovery = roundMoney(advanceRecovery + installment);
      }
    }

    const netSalary = computeNetSalary({
      basicSalary,
      allowances,
      bonuses,
      overtimePay,
      deductions,
      advanceRecovery,
      loanRecovery,
    });

    const payrollNumber =
      existing?.payrollNumber ||
      (await nextSequence('payroll', 'PAY', 1000));

    const payload = {
      payrollNumber,
      employeeId: emp._id,
      periodMonth,
      payType,
      workedDays: effectiveWorkedDays,
      workedHours,
      overtimeHours,
      lateDays,
      basicSalary,
      allowances,
      bonuses,
      overtimePay,
      deductions,
      advanceRecovery,
      loanRecovery,
      otherRecoveries: 0,
      netSalary,
      paidAmount: 0,
      dueAmount: netSalary,
      approvalStatus: existing?.approvalStatus || 'Pending Approval',
      paymentStatus: 'Unpaid',
      createdBy: actor?._id || actor?.id || null,
    };

    const saved = existing
      ? await Payroll.findByIdAndUpdate(existing._id, { $set: payload }, { new: true })
      : await Payroll.create(payload);

    createdOrUpdated.push(saved);
  }

  await recordAuditLog({
    actor,
    module: 'Payroll',
    action: 'Generated payroll',
    entityType: 'Payroll',
    details: `Generated ${createdOrUpdated.length} payroll record(s) for ${periodMonth}`,
  });

  return createdOrUpdated;
}

export async function approvePayroll(payrollId, actor) {
  const payroll = await Payroll.findById(payrollId);
  if (!payroll) throw new AppError('Payroll record not found.', 404);
  if (payroll.approvalStatus === 'Approved') return payroll;

  const prev = payroll.approvalStatus;
  payroll.approvalStatus = 'Approved';
  payroll.approvedBy = actor._id || actor.id;
  payroll.approvedAt = new Date();
  await payroll.save();

  await recordAuditLog({
    actor,
    module: 'Payroll',
    action: 'Approved payroll',
    entityType: 'Payroll',
    entityId: payroll._id,
    details: `${payroll.payrollNumber} approved (Net: ৳${payroll.netSalary.toFixed(2)})`,
    previousValue: { approvalStatus: prev },
    newValue: { approvalStatus: 'Approved' },
  });

  return payroll;
}

/**
 * Pays a salary (full or partial) and automatically records the actual cash payment
 * as an Expense in the financial system. Unpaid salaries are never recorded as cash expenses.
 */
export async function payPayroll(payrollId, { amount, paymentMethod = 'cash', reference = '', actor }) {
  return withTransaction(async (session) => {
    const payroll = await Payroll.findById(payrollId)
      .populate('employeeId', 'name employeeCode')
      .session(session);
    if (!payroll) throw new AppError('Payroll record not found.', 404);

    if (payroll.approvalStatus !== 'Approved') {
      throw new AppError('Payroll must be approved before paying.', 409);
    }
    if (payroll.paymentStatus === 'Paid' || payroll.dueAmount <= 0) {
      throw new AppError('This payroll has already been paid in full.', 409);
    }

    const payAmount = roundMoney(Number(amount ?? payroll.dueAmount));
    if (payAmount <= 0 || payAmount > roundMoney(payroll.dueAmount + 0.01)) {
      throw new AppError(
        `Invalid payment amount. Remaining due is ৳${payroll.dueAmount.toFixed(2)}.`,
        400
      );
    }

    const empName = payroll.employeeId?.name || 'Employee';
    const expenseNumber = await nextSequence('expense', 'EXP', 1000, session);
    const [expense] = await Expense.create(
      [
        {
          expenseNumber,
          category: 'Employee salaries',
          description: `Salary payment for ${empName} (${payroll.periodMonth}) — ${payroll.payrollNumber}`,
          amount: payAmount,
          date: new Date(),
          paymentMethod,
          vendorOrRecipient: empName,
          approvalStatus: 'Approved',
          paymentStatus: 'Paid',
          paidAt: new Date(),
          sourceType: 'payroll',
          sourceRefId: String(payroll._id),
          isOperatingExpense: true,
          createdBy: actor?._id || actor?.id || null,
          approvedBy: actor?._id || actor?.id || null,
        },
      ],
      { session }
    );

    payroll.payments.push({
      amount: payAmount,
      paymentMethod,
      reference,
      paidAt: new Date(),
      paidBy: actor?._id || actor?.id || null,
      expenseId: expense._id,
    });
    payroll.paidAmount = roundMoney(payroll.paidAmount + payAmount);
    payroll.dueAmount = roundMoney(Math.max(0, payroll.netSalary - payroll.paidAmount));
    payroll.paymentStatus = payroll.dueAmount <= 0 ? 'Paid' : 'Partial';
    await payroll.save({ session });

    // Settle advance/loan recoveries once payroll is paid
    if (payroll.paymentStatus === 'Paid' && (payroll.advanceRecovery > 0 || payroll.loanRecovery > 0)) {
      let remainingToSettle = roundMoney(payroll.advanceRecovery + payroll.loanRecovery);
      const advances = await SalaryAdvance.find({
        employeeId: payroll.employeeId._id || payroll.employeeId,
        status: 'Disbursed',
        remainingAmount: { $gt: 0 },
      }).session(session);

      for (const adv of advances) {
        if (remainingToSettle <= 0) break;
        const deduct = Math.min(adv.remainingAmount, remainingToSettle);
        adv.recoveredAmount = roundMoney(adv.recoveredAmount + deduct);
        adv.remainingAmount = roundMoney(adv.remainingAmount - deduct);
        if (adv.remainingAmount <= 0) adv.status = 'Settled';
        await adv.save({ session });
        remainingToSettle = roundMoney(remainingToSettle - deduct);
      }
    }

    await recordAuditLog({
      actor,
      module: 'Payroll',
      action: 'Paid salary',
      entityType: 'Payroll',
      entityId: payroll._id,
      details: `Paid ৳${payAmount.toFixed(2)} to ${empName} (${payroll.payrollNumber}) via ${paymentMethod}`,
      newValue: {
        paidAmount: payroll.paidAmount,
        dueAmount: payroll.dueAmount,
        paymentStatus: payroll.paymentStatus,
        expenseNumber: expense.expenseNumber,
      },
      session,
    });

    return { payroll, expense };
  });
}

export async function issueSalaryAdvance({
  employeeId,
  type = 'Advance',
  amount,
  monthlyInstallment = 0,
  paymentMethod = 'cash',
  reason = '',
  actor,
}) {
  return withTransaction(async (session) => {
    const employee = await Employee.findById(employeeId).session(session);
    if (!employee) throw new AppError('Employee not found.', 404);

    const amt = roundMoney(Number(amount) || 0);
    if (amt <= 0) throw new AppError('Advance amount must be positive.', 400);

    const expenseNumber = await nextSequence('expense', 'EXP', 1000, session);
    // Advance cash outflow tracked as non-OpEx cash outflow to prevent double counting when payroll settles
    const [expense] = await Expense.create(
      [
        {
          expenseNumber,
          category: 'Employee advances',
          description: `${type} disbursed to ${employee.name}`,
          amount: amt,
          date: new Date(),
          paymentMethod,
          vendorOrRecipient: employee.name,
          approvalStatus: 'Approved',
          paymentStatus: 'Paid',
          paidAt: new Date(),
          sourceType: 'salary_advance',
          sourceRefId: String(employee._id),
          isOperatingExpense: false,
          createdBy: actor?._id || actor?.id || null,
          approvedBy: actor?._id || actor?.id || null,
        },
      ],
      { session }
    );

    const [advance] = await SalaryAdvance.create(
      [
        {
          employeeId: employee._id,
          type,
          amount: amt,
          recoveredAmount: 0,
          remainingAmount: amt,
          monthlyInstallment: roundMoney(monthlyInstallment || amt),
          reason,
          paymentMethod,
          status: 'Disbursed',
          expenseId: expense._id,
          approvedBy: actor?._id || actor?.id || null,
        },
      ],
      { session }
    );

    await recordAuditLog({
      actor,
      module: 'Payroll',
      action: `Disbursed ${type}`,
      entityType: 'SalaryAdvance',
      entityId: advance._id,
      details: `${type} of ৳${amt.toFixed(2)} to ${employee.name}`,
      session,
    });

    return { advance, expense };
  });
}
