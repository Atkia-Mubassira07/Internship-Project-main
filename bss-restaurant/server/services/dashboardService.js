import { Order, PaymentTransaction } from '../models/Order.js';
import { Expense } from '../models/Expense.js';
import { Employee } from '../models/Employee.js';
import { Attendance } from '../models/Attendance.js';
import { Payroll } from '../models/Payroll.js';
import { Ingredient } from '../models/Ingredient.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { Table } from '../models/Table.js';
import { FoodItem } from '../models/FoodItem.js';
import { resolveDateRange, toDhakaDateString } from '../utils/dateRange.js';
import { roundMoney } from '../utils/validators.js';

async function summarizeRange(start, end) {
  const [orders, expenses] = await Promise.all([
    Order.find({
      createdAt: { $gte: start, $lte: end },
      status: { $ne: 'Cancelled' },
    })
      .select('subtotal serviceChargeAmount discountAmount refundedAmount totalAmount totalCostOfGoods status')
      .lean(),
    Expense.find({
      date: { $gte: start, $lte: end },
      approvalStatus: { $ne: 'Rejected' },
      paymentStatus: { $ne: 'Cancelled' },
      isOperatingExpense: true,
    })
      .select('amount')
      .lean(),
  ]);

  const grossSales = roundMoney(
    orders.reduce((s, o) => s + (o.subtotal || 0) + (o.serviceChargeAmount || 0), 0)
  );
  const discounts = roundMoney(orders.reduce((s, o) => s + (o.discountAmount || 0), 0));
  const refunds = roundMoney(orders.reduce((s, o) => s + (o.refundedAmount || 0), 0));
  const netSales = roundMoney(grossSales - discounts - refunds);
  const cogs = roundMoney(
    orders.filter((o) => o.status !== 'Refunded').reduce((s, o) => s + (o.totalCostOfGoods || 0), 0)
  );
  const operatingExpenses = roundMoney(expenses.reduce((s, e) => s + (e.amount || 0), 0));
  const grossProfit = roundMoney(netSales - cogs);
  const netProfit = roundMoney(grossProfit - operatingExpenses);

  return {
    sales: netSales,
    grossSales,
    cogs,
    expenses: operatingExpenses,
    grossProfit,
    netProfit,
    orderCount: orders.length,
  };
}

export async function getDashboardData(rangeParams = {}) {
  const activeRange = resolveDateRange(rangeParams);
  const todayRange = resolveDateRange({ preset: 'today' });
  const monthRange = resolveDateRange({ preset: 'this_month' });
  const todayStr = toDhakaDateString(new Date());

  const [
    selectedMetrics,
    todayMetrics,
    monthMetrics,
    totalEmployees,
    employeesWorkingNow,
    pendingSalariesAgg,
    inventoryIngredients,
    pendingPurchaseOrdersCount,
    pendingCustomerOrdersCount,
    bestSellingFoods,
    recentTransactions,
    recentOrders,
    tables,
    menuItemsCount,
    dailySeriesOrders,
    dailySeriesExpenses,
  ] = await Promise.all([
    summarizeRange(activeRange.start, activeRange.end),
    summarizeRange(todayRange.start, todayRange.end),
    summarizeRange(monthRange.start, monthRange.end),

    Employee.countDocuments({ employmentStatus: { $in: ['Active', 'Probation'] } }),
    Attendance.countDocuments({
      date: todayStr,
      clockIn: { $ne: null },
      clockOut: null,
    }),

    Payroll.aggregate([
      {
        $match: {
          paymentStatus: { $in: ['Unpaid', 'Partial'] },
          approvalStatus: { $ne: 'Rejected' },
        },
      },
      { $group: { _id: null, total: { $sum: '$dueAmount' }, count: { $sum: 1 } } },
    ]),

    Ingredient.find({ isActive: true })
      .select('name category unit currentStock minimumStock purchasePrice expiryDate')
      .lean(),

    PurchaseOrder.countDocuments({
      status: { $in: ['Draft', 'Pending Approval', 'Approved', 'Partially Received'] },
    }),

    Order.countDocuments({
      status: { $in: ['Pending', 'Confirmed', 'Preparing', 'Prepared to Serve'] },
    }),

    Order.aggregate([
      {
        $match: {
          createdAt: { $gte: activeRange.start, $lte: activeRange.end },
          status: { $nin: ['Cancelled', 'Refunded'] },
        },
      },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.foodId',
          name: { $first: '$items.name' },
          image: { $first: '$items.image' },
          unitPrice: { $first: '$items.discountedUnitPrice' },
          sold: { $sum: '$items.qty' },
          revenue: { $sum: '$items.lineTotal' },
        },
      },
      { $sort: { sold: -1 } },
      { $limit: 5 },
    ]),

    PaymentTransaction.find({
      createdAt: { $gte: activeRange.start, $lte: activeRange.end },
    })
      .populate('orderId', 'orderNumber customerName')
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),

    Order.find({
      createdAt: { $gte: activeRange.start, $lte: activeRange.end },
    })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean(),

    Table.find({ isActive: true }).select('name status seats').lean(),
    FoodItem.countDocuments({ isActive: true }),

    Order.aggregate([
      {
        $match: {
          createdAt: { $gte: activeRange.start, $lte: activeRange.end },
          status: { $ne: 'Cancelled' },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt',
              timezone: 'Asia/Dhaka',
            },
          },
          revenue: {
            $sum: {
              $subtract: [
                { $add: ['$subtotal', '$serviceChargeAmount'] },
                { $add: ['$discountAmount', '$refundedAmount'] },
              ],
            },
          },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),

    Expense.aggregate([
      {
        $match: {
          date: { $gte: activeRange.start, $lte: activeRange.end },
          approvalStatus: { $ne: 'Rejected' },
          paymentStatus: { $ne: 'Cancelled' },
          isOperatingExpense: true,
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$date',
              timezone: 'Asia/Dhaka',
            },
          },
          expense: { $sum: '$amount' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const totalInventoryValue = roundMoney(
    inventoryIngredients.reduce(
      (s, ing) => s + Math.max(0, ing.currentStock) * (ing.purchasePrice || 0),
      0
    )
  );
  const lowStockIngredients = inventoryIngredients.filter(
    (ing) => ing.currentStock <= ing.minimumStock
  );

  // Merge revenue and expense series by date
  const seriesMap = new Map();
  for (const row of dailySeriesOrders) {
    seriesMap.set(row._id, {
      date: row._id,
      revenue: roundMoney(row.revenue),
      expense: 0,
      orders: row.orders,
    });
  }
  for (const row of dailySeriesExpenses) {
    const cur = seriesMap.get(row._id) || {
      date: row._id,
      revenue: 0,
      expense: 0,
      orders: 0,
    };
    cur.expense = roundMoney(row.expense);
    seriesMap.set(row._id, cur);
  }
  const chartSeries = [...seriesMap.values()].sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  return {
    period: {
      preset: activeRange.preset,
      startDate: activeRange.startDate,
      endDate: activeRange.endDate,
    },
    selectedPeriod: selectedMetrics,
    today: {
      totalSales: todayMetrics.sales,
      totalExpenses: todayMetrics.expenses,
      grossProfit: todayMetrics.grossProfit,
      estimatedNetProfit: todayMetrics.netProfit,
      orderCount: todayMetrics.orderCount,
    },
    monthly: {
      revenue: monthMetrics.sales,
      expenses: monthMetrics.expenses,
      profit: monthMetrics.netProfit,
      orderCount: monthMetrics.orderCount,
    },
    workforce: {
      totalEmployees,
      currentlyWorking: employeesWorkingNow,
      pendingSalaryPayments: roundMoney(pendingSalariesAgg[0]?.total || 0),
      pendingSalaryCount: pendingSalariesAgg[0]?.count || 0,
    },
    inventory: {
      totalValue: totalInventoryValue,
      lowStockCount: lowStockIngredients.length,
      lowStockIngredients: lowStockIngredients.slice(0, 8),
    },
    operations: {
      pendingPurchaseOrders: pendingPurchaseOrdersCount,
      pendingCustomerOrders: pendingCustomerOrdersCount,
      menuItemsCount,
      tablesTotal: tables.length,
      tablesAvailable: tables.filter((t) => t.status === 'Available').length,
      tablesOccupied: tables.filter((t) => t.status === 'Occupied').length,
      tablesReserved: tables.filter((t) => t.status === 'Reserved').length,
    },
    bestSellingFoods,
    recentTransactions,
    recentOrders,
    chartSeries,
  };
}
