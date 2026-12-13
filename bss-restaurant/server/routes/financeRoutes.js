import { Router } from 'express';
import { Expense, RecurringExpense } from '../models/Expense.js';
import { Customer } from '../models/Customer.js';
import { Order } from '../models/Order.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { AppError } from '../middleware/errorHandler.js';
import { parsePagination, buildPaginatedResponse } from '../utils/pagination.js';
import { resolveDateRange } from '../utils/dateRange.js';
import { nextSequence } from '../utils/sequences.js';
import {
  createExpense,
  updateExpenseStatus,
  generateDueRecurringExpenses,
} from '../services/expenseService.js';
import { getFinancialOverview } from '../services/financeService.js';
import {
  generateReportData,
  buildExcelBuffer,
  buildPdfBuffer,
} from '../services/reportService.js';

const router = Router();
router.use(authenticate);

// Expenses
router.get('/expenses', requirePermission('expenses:view'), async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 25 });
    const filter = {};
    if (req.query.category && req.query.category !== 'All') filter.category = req.query.category;
    if (req.query.paymentStatus && req.query.paymentStatus !== 'All') {
      filter.paymentStatus = req.query.paymentStatus;
    }
    if (req.query.preset || (req.query.startDate && req.query.endDate)) {
      const { start, end } = resolveDateRange(req.query);
      filter.date = { $gte: start, $lte: end };
    }
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ description: rx }, { vendorOrRecipient: rx }, { expenseNumber: rx }];
    }

    const [items, total, recurring] = await Promise.all([
      Expense.find(filter)
        .populate('createdBy', 'name')
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Expense.countDocuments(filter),
      RecurringExpense.find().sort({ createdAt: -1 }).lean(),
    ]);

    res.json({
      success: true,
      ...buildPaginatedResponse(items, total, { page, limit }),
      recurringTemplates: recurring,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/expenses', requirePermission('expenses:create'), async (req, res, next) => {
  try {
    const expense = await createExpense(req.body, req.user);
    res.status(201).json({ success: true, expense });
  } catch (err) {
    next(err);
  }
});

router.patch('/expenses/:id/status', requirePermission('expenses:approve', 'expenses:pay'), async (req, res, next) => {
  try {
    const expense = await updateExpenseStatus(req.params.id, req.body, req.user);
    res.json({ success: true, expense });
  } catch (err) {
    next(err);
  }
});

router.post('/recurring-expenses', requirePermission('expenses:create'), async (req, res, next) => {
  try {
    const template = await RecurringExpense.create({
      ...req.body,
      createdBy: req.user._id,
    });
    res.status(201).json({ success: true, template });
  } catch (err) {
    next(err);
  }
});

router.post('/recurring-expenses/run', requirePermission('expenses:create'), async (req, res, next) => {
  try {
    const generated = await generateDueRecurringExpenses(req.user);
    res.json({ success: true, generatedCount: generated.length, generated });
  } catch (err) {
    next(err);
  }
});

// Financial Overview
router.get('/finance/overview', requirePermission('finance:view'), async (req, res, next) => {
  try {
    const overview = await getFinancialOverview({
      preset: req.query.preset || 'this_month',
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    res.json({ success: true, overview });
  } catch (err) {
    next(err);
  }
});

// Customers
router.get('/customers', requirePermission('customers:view'), async (req, res, next) => {
  try {
    const filter = { isActive: true };
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ name: rx }, { phone: rx }, { email: rx }, { customerCode: rx }];
    }
    const customers = await Customer.find(filter).sort({ totalSpending: -1, createdAt: -1 }).lean();
    res.json({ success: true, customers });
  } catch (err) {
    next(err);
  }
});

router.post('/customers', requirePermission('customers:manage'), async (req, res, next) => {
  try {
    const customerCode = await nextSequence('customer', 'CUST', 100);
    const customer = await Customer.create({
      customerCode,
      ...req.body,
    });
    res.status(201).json({ success: true, customer });
  } catch (err) {
    next(err);
  }
});

router.get('/customers/:id/history', requirePermission('customers:view'), async (req, res, next) => {
  try {
    const [customer, orders] = await Promise.all([
      Customer.findById(req.params.id).lean(),
      Order.find({ customerId: req.params.id }).sort({ createdAt: -1 }).lean(),
    ]);
    if (!customer) throw new AppError('Customer not found.', 404);
    res.json({ success: true, customer, orders });
  } catch (err) {
    next(err);
  }
});

router.post('/customers/:id/feedback', requirePermission('customers:manage'), async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) throw new AppError('Customer not found.', 404);
    customer.feedback.push({
      orderId: req.body.orderId || null,
      rating: Number(req.body.rating) || 5,
      comment: req.body.comment || '',
    });
    await customer.save();
    res.status(201).json({ success: true, customer });
  } catch (err) {
    next(err);
  }
});

// Reports & Exports
router.get('/reports/:type', requirePermission('reports:view'), async (req, res, next) => {
  try {
    const financialTypes = [
      'daily_revenue',
      'monthly_revenue',
      'daily_expense',
      'monthly_expense',
      'profit_loss',
      'cash_flow',
      'salary_expense',
      'supplier_payment',
      'outstanding_liabilities',
    ];
    if (
      financialTypes.includes(req.params.type) &&
      req.user.role !== 'superadmin' &&
      !req.user.permissions.includes('reports:financial')
    ) {
      throw new AppError('Access denied for financial reports.', 403);
    }

    const report = await generateReportData(req.params.type, req.query);
    res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
});

router.get('/reports/:type/export', requirePermission('reports:export', 'reports:view'), async (req, res, next) => {
  try {
    const format = req.query.format === 'pdf' ? 'pdf' : 'xlsx';
    const report = await generateReportData(req.params.type, req.query);

    if (format === 'pdf') {
      const buffer = await buildPdfBuffer(report);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="bss-${req.params.type}-${report.period.endDate}.pdf"`
      );
      return res.send(buffer);
    }

    const buffer = await buildExcelBuffer(report);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="bss-${req.params.type}-${report.period.endDate}.xlsx"`
    );
    return res.send(Buffer.from(buffer));
  } catch (err) {
    next(err);
  }
});

export default router;
