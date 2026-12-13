import { Order, PaymentTransaction } from '../models/Order.js';
import { Expense } from '../models/Expense.js';
import { Payroll } from '../models/Payroll.js';
import { Supplier } from '../models/Supplier.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { Ingredient } from '../models/Ingredient.js';
import { resolveDateRange } from '../utils/dateRange.js';
import { roundMoney } from '../utils/validators.js';

export async function getFinancialOverview(rangeParams = {}) {
  const { start, end, preset, startDate, endDate } = resolveDateRange(rangeParams);

  const [
    salesOrders,
    paymentTxns,
    operatingExpensesList,
    allCashExpensesList,
    unpaidExpensesAgg,
    payrollLiabilitiesAgg,
    supplierLiabilitiesAgg,
    inventoryValuationAgg,
    salesByFoodAgg,
    salesByEmployeeAgg,
    salesByMethodAgg,
    outstandingCustomerOrdersAgg,
  ] = await Promise.all([
    Order.find({
      createdAt: { $gte: start, $lte: end },
      status: { $ne: 'Cancelled' },
    })
      .select(
        'orderNumber subtotal discountAmount vatAmount serviceChargeAmount totalAmount totalCostOfGoods paidAmount dueAmount refundedAmount status paymentStatus createdAt'
      )
      .lean(),

    PaymentTransaction.find({
      createdAt: { $gte: start, $lte: end },
    }).lean(),

    // Operating Expenses incurred (excludes supplier_payment and salary_advance to avoid double-counting)
    Expense.find({
      date: { $gte: start, $lte: end },
      approvalStatus: { $ne: 'Rejected' },
      paymentStatus: { $ne: 'Cancelled' },
      isOperatingExpense: true,
    })
      .sort({ date: -1 })
      .lean(),

    // Actual cash payments made in Expense ledger
    Expense.find({
      paidAt: { $gte: start, $lte: end },
      paymentStatus: 'Paid',
      approvalStatus: { $ne: 'Rejected' },
    }).lean(),

    Expense.aggregate([
      {
        $match: {
          paymentStatus: 'Unpaid',
          approvalStatus: { $ne: 'Rejected' },
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),

    Payroll.aggregate([
      {
        $match: {
          paymentStatus: { $in: ['Unpaid', 'Partial'] },
          approvalStatus: { $ne: 'Rejected' },
        },
      },
      { $group: { _id: null, totalDue: { $sum: '$dueAmount' }, count: { $sum: 1 } } },
    ]),

    Supplier.aggregate([
      { $match: { isActive: true, outstandingBalance: { $gt: 0 } } },
      { $group: { _id: null, totalDue: { $sum: '$outstandingBalance' }, count: { $sum: 1 } } },
    ]),

    Ingredient.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: null,
          totalValue: {
            $sum: {
              $multiply: [{ $max: ['$currentStock', 0] }, '$purchasePrice'],
            },
          },
        },
      },
    ]),

    Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          status: { $nin: ['Cancelled', 'Refunded'] },
        },
      },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.foodId',
          name: { $first: '$items.name' },
          qtySold: { $sum: '$items.qty' },
          revenue: { $sum: '$items.lineTotal' },
          cogs: { $sum: '$items.totalCostSnapshot' },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 15 },
    ]),

    Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          status: { $nin: ['Cancelled', 'Refunded'] },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'createdBy',
          foreignField: '_id',
          as: 'creator',
        },
      },
      {
        $group: {
          _id: '$createdBy',
          staffName: { $first: { $ifNull: [{ $arrayElemAt: ['$creator.name', 0] }, 'POS Staff'] } },
          orderCount: { $sum: 1 },
          totalSales: { $sum: '$totalAmount' },
        },
      },
      { $sort: { totalSales: -1 } },
    ]),

    PaymentTransaction.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          type: 'payment',
        },
      },
      {
        $group: {
          _id: '$paymentMethod',
          count: { $sum: 1 },
          amount: { $sum: '$amount' },
        },
      },
      { $sort: { amount: -1 } },
    ]),

    Order.aggregate([
      {
        $match: {
          status: { $nin: ['Cancelled', 'Refunded'] },
          dueAmount: { $gt: 0 },
        },
      },
      {
        $group: {
          _id: null,
          totalDue: { $sum: '$dueAmount' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const grossSales = roundMoney(
    salesOrders.reduce((s, o) => s + (o.subtotal || 0) + (o.serviceChargeAmount || 0), 0)
  );
  const discounts = roundMoney(
    salesOrders.reduce((s, o) => s + (o.discountAmount || 0), 0)
  );
  const taxCollected = roundMoney(
    salesOrders.reduce((s, o) => s + (o.vatAmount || 0), 0)
  );
  const refunds = roundMoney(
    paymentTxns
      .filter((t) => t.type === 'refund')
      .reduce((s, t) => s + (t.amount || 0), 0)
  );
  const netSales = roundMoney(grossSales - discounts - refunds);

  // COGS comes from completed/paid/served orders' recipe cost snapshot
  const cogs = roundMoney(
    salesOrders
      .filter((o) => o.status !== 'Refunded')
      .reduce((s, o) => s + (o.totalCostOfGoods || 0), 0)
  );
  const grossProfit = roundMoney(netSales - cogs);

  const operatingExpenses = roundMoney(
    operatingExpensesList.reduce((s, e) => s + (e.amount || 0), 0)
  );
  const operatingProfit = roundMoney(grossProfit - operatingExpenses);

  const cashReceived = roundMoney(
    paymentTxns
      .filter((t) => t.type === 'payment')
      .reduce((s, t) => s + (t.amount || 0), 0)
  );
  const cashRefunded = refunds;
  const netCashInflow = roundMoney(cashReceived - cashRefunded);
  const actualPaymentsMade = roundMoney(
    allCashExpensesList.reduce((s, e) => s + (e.amount || 0), 0)
  );
  const netCashFlow = roundMoney(netCashInflow - actualPaymentsMade);

  const expensesByCategoryMap = new Map();
  for (const exp of operatingExpensesList) {
    expensesByCategoryMap.set(
      exp.category,
      roundMoney((expensesByCategoryMap.get(exp.category) || 0) + exp.amount)
    );
  }
  const expensesByCategory = [...expensesByCategoryMap.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  const openPoPayablesAgg = await PurchaseOrder.aggregate([
    { $match: { status: { $in: ['Received', 'Partially Received'] }, dueAmount: { $gt: 0 } } },
    { $group: { _id: null, totalDue: { $sum: '$dueAmount' } } },
  ]);

  return {
    period: { preset, startDate, endDate },
    pnl: {
      totalRevenue: grossSales,
      discounts,
      refunds,
      netSales,
      costOfGoodsSold: cogs,
      grossProfit,
      operatingExpenses,
      operatingProfit,
      taxCollected,
    },
    cashFlow: {
      salesRecorded: roundMoney(
        salesOrders.reduce((s, o) => s + (o.totalAmount || 0), 0)
      ),
      cashReceived,
      cashRefunded,
      netCashInflow,
      expensesIncurred: operatingExpenses,
      actualPaymentsMade,
      netCashFlow,
    },
    liabilities: {
      accountsPayableExpenses: roundMoney(unpaidExpensesAgg[0]?.total || 0),
      supplierPayables: roundMoney(
        supplierLiabilitiesAgg[0]?.totalDue || openPoPayablesAgg[0]?.totalDue || 0
      ),
      outstandingPayroll: roundMoney(payrollLiabilitiesAgg[0]?.totalDue || 0),
      unpaidPayrollCount: payrollLiabilitiesAgg[0]?.count || 0,
      outstandingCustomerPayments: roundMoney(outstandingCustomerOrdersAgg[0]?.totalDue || 0),
      outstandingCustomerOrderCount: outstandingCustomerOrdersAgg[0]?.count || 0,
    },
    inventoryValue: roundMoney(inventoryValuationAgg[0]?.totalValue || 0),
    salesByFood: salesByFoodAgg,
    salesByEmployee: salesByEmployeeAgg,
    salesByPaymentMethod: salesByMethodAgg,
    expensesByCategory,
  };
}
