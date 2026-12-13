import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { Order } from '../models/Order.js';
import { Expense } from '../models/Expense.js';
import { Ingredient, StockMovement } from '../models/Ingredient.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { SupplierPayment } from '../models/Supplier.js';
import { Attendance } from '../models/Attendance.js';
import { Payroll } from '../models/Payroll.js';
import { resolveDateRange, toDhakaDateString } from '../utils/dateRange.js';
import { getFinancialOverview } from './financeService.js';
import { roundMoney } from '../utils/validators.js';

export async function generateReportData(reportType, query = {}) {
  const { start, end, startDate, endDate, preset } = resolveDateRange(query);

  switch (reportType) {
    case 'daily_revenue':
    case 'monthly_revenue': {
      const format = reportType === 'daily_revenue' ? '%Y-%m-%d' : '%Y-%m';
      const rows = await Order.aggregate([
        { $match: { createdAt: { $gte: start, $lte: end }, status: { $ne: 'Cancelled' } } },
        {
          $group: {
            _id: { $dateToString: { format, date: '$createdAt', timezone: 'Asia/Dhaka' } },
            orders: { $sum: 1 },
            grossSales: { $sum: { $add: ['$subtotal', '$serviceChargeAmount'] } },
            discounts: { $sum: '$discountAmount' },
            refunds: { $sum: '$refundedAmount' },
            vatCollected: { $sum: '$vatAmount' },
            cogs: { $sum: '$totalCostOfGoods' },
          },
        },
        { $sort: { _id: -1 } },
      ]);
      return {
        title: reportType === 'daily_revenue' ? 'Daily Revenue Report' : 'Monthly Revenue Report',
        period: { preset, startDate, endDate },
        columns: ['Period', 'Orders', 'Gross Sales (BDT)', 'Discounts', 'Refunds', 'Net Sales', 'VAT', 'COGS', 'Gross Profit'],
        rows: rows.map((r) => {
          const net = roundMoney(r.grossSales - r.discounts - r.refunds);
          return [
            r._id,
            r.orders,
            roundMoney(r.grossSales),
            roundMoney(r.discounts),
            roundMoney(r.refunds),
            net,
            roundMoney(r.vatCollected),
            roundMoney(r.cogs),
            roundMoney(net - r.cogs),
          ];
        }),
      };
    }

    case 'daily_expense':
    case 'monthly_expense': {
      const format = reportType === 'daily_expense' ? '%Y-%m-%d' : '%Y-%m';
      const rows = await Expense.aggregate([
        {
          $match: {
            date: { $gte: start, $lte: end },
            approvalStatus: { $ne: 'Rejected' },
            paymentStatus: { $ne: 'Cancelled' },
            isOperatingExpense: true,
          },
        },
        {
          $group: {
            _id: {
              period: { $dateToString: { format, date: '$date', timezone: 'Asia/Dhaka' } },
              category: '$category',
            },
            count: { $sum: 1 },
            amount: { $sum: '$amount' },
          },
        },
        { $sort: { '_id.period': -1, amount: -1 } },
      ]);
      return {
        title: reportType === 'daily_expense' ? 'Daily Expense Report' : 'Monthly Expense Report',
        period: { preset, startDate, endDate },
        columns: ['Period', 'Category', 'Entries', 'Amount (BDT)'],
        rows: rows.map((r) => [r._id.period, r._id.category, r.count, roundMoney(r.amount)]),
      };
    }

    case 'profit_loss': {
      const fin = await getFinancialOverview(query);
      return {
        title: 'Profit & Loss Statement',
        period: fin.period,
        columns: ['Line Item', 'Amount (BDT)'],
        rows: [
          ['Total Revenue (Gross Sales)', fin.pnl.totalRevenue],
          ['Less: Discounts', -fin.pnl.discounts],
          ['Less: Refunds', -fin.pnl.refunds],
          ['Net Sales', fin.pnl.netSales],
          ['Less: Cost of Goods Sold (COGS)', -fin.pnl.costOfGoodsSold],
          ['Gross Profit', fin.pnl.grossProfit],
          ['Less: Operating Expenses', -fin.pnl.operatingExpenses],
          ['Operating Profit (Net)', fin.pnl.operatingProfit],
          ['VAT Collected (Tax Liability)', fin.pnl.taxCollected],
        ],
      };
    }

    case 'cash_flow': {
      const fin = await getFinancialOverview(query);
      return {
        title: 'Cash Flow Summary',
        period: fin.period,
        columns: ['Cash Flow Component', 'Amount (BDT)'],
        rows: [
          ['Sales Recorded (Accrual)', fin.cashFlow.salesRecorded],
          ['Cash Received from Customers', fin.cashFlow.cashReceived],
          ['Cash Refunded to Customers', -fin.cashFlow.cashRefunded],
          ['Net Cash Inflow from Sales', fin.cashFlow.netCashInflow],
          ['Actual Payments Made (Expenses, Payroll, Suppliers)', -fin.cashFlow.actualPaymentsMade],
          ['Net Cash Flow', fin.cashFlow.netCashFlow],
        ],
      };
    }

    case 'salary_expense': {
      const expenses = await Expense.find({
        date: { $gte: start, $lte: end },
        category: { $in: ['Employee salaries', 'Employee advances'] },
        paymentStatus: 'Paid',
      })
        .sort({ date: -1 })
        .lean();
      return {
        title: 'Salary & Advance Expense Report',
        period: { preset, startDate, endDate },
        columns: ['Expense #', 'Date', 'Category', 'Recipient', 'Method', 'Amount (BDT)'],
        rows: expenses.map((e) => [
          e.expenseNumber,
          toDhakaDateString(e.date),
          e.category,
          e.vendorOrRecipient,
          e.paymentMethod,
          roundMoney(e.amount),
        ]),
      };
    }

    case 'supplier_payment': {
      const payments = await SupplierPayment.find({
        paidAt: { $gte: start, $lte: end },
      })
        .populate('supplierId', 'name supplierCode')
        .sort({ paidAt: -1 })
        .lean();
      return {
        title: 'Supplier Payment Report',
        period: { preset, startDate, endDate },
        columns: ['Payment #', 'Date', 'Supplier', 'Method', 'Reference', 'Amount (BDT)'],
        rows: payments.map((p) => [
          p.paymentNumber,
          toDhakaDateString(p.paidAt),
          p.supplierId?.name || 'Supplier',
          p.paymentMethod,
          p.reference || '—',
          roundMoney(p.amount),
        ]),
      };
    }

    case 'outstanding_liabilities': {
      const fin = await getFinancialOverview(query);
      return {
        title: 'Outstanding Liabilities & Receivables Report',
        period: fin.period,
        columns: ['Liability / Receivable Type', 'Amount (BDT)'],
        rows: [
          ['Supplier Accounts Payable', fin.liabilities.supplierPayables],
          ['Unpaid Operating Expenses', fin.liabilities.accountsPayableExpenses],
          ['Outstanding Employee Payroll Liabilities', fin.liabilities.outstandingPayroll],
          ['Total Liabilities', roundMoney(
            fin.liabilities.supplierPayables +
              fin.liabilities.accountsPayableExpenses +
              fin.liabilities.outstandingPayroll
          )],
          ['Outstanding Customer Payments (Receivable)', fin.liabilities.outstandingCustomerPayments],
        ],
      };
    }

    case 'daily_orders':
    case 'monthly_orders': {
      const orders = await Order.find({
        createdAt: { $gte: start, $lte: end },
      })
        .sort({ createdAt: -1 })
        .lean();
      return {
        title: reportType === 'daily_orders' ? 'Daily Orders Report' : 'Monthly Orders Report',
        period: { preset, startDate, endDate },
        columns: ['Order #', 'Date', 'Type', 'Table', 'Customer', 'Status', 'Payment', 'Total (BDT)'],
        rows: orders.map((o) => [
          o.orderNumber,
          toDhakaDateString(o.createdAt),
          o.orderType,
          o.tableName || '—',
          o.customerName,
          o.status,
          o.paymentStatus,
          roundMoney(o.totalAmount),
        ]),
      };
    }

    case 'best_selling':
    case 'low_selling': {
      const sortDir = reportType === 'best_selling' ? -1 : 1;
      const rows = await Order.aggregate([
        { $match: { createdAt: { $gte: start, $lte: end }, status: { $nin: ['Cancelled', 'Refunded'] } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.foodId',
            name: { $first: '$items.name' },
            qtySold: { $sum: '$items.qty' },
            revenue: { $sum: '$items.lineTotal' },
            cost: { $sum: '$items.totalCostSnapshot' },
          },
        },
        { $sort: { qtySold: sortDir } },
      ]);
      return {
        title: reportType === 'best_selling' ? 'Best-Selling Products Report' : 'Low-Selling Products Report',
        period: { preset, startDate, endDate },
        columns: ['Item Name', 'Qty Sold', 'Revenue (BDT)', 'Cost (BDT)', 'Gross Profit (BDT)'],
        rows: rows.map((r) => [
          r.name,
          r.qtySold,
          roundMoney(r.revenue),
          roundMoney(r.cost),
          roundMoney(r.revenue - r.cost),
        ]),
      };
    }

    case 'inventory': {
      const items = await Ingredient.find({ isActive: true }).sort({ name: 1 }).lean();
      return {
        title: 'Inventory Valuation & Stock Report',
        period: { preset, startDate, endDate },
        columns: ['Ingredient', 'Category', 'Unit', 'Current Stock', 'Min Stock', 'Unit Cost', 'Valuation (BDT)', 'Location'],
        rows: items.map((i) => [
          i.name,
          i.category,
          i.unit,
          i.currentStock,
          i.minimumStock,
          roundMoney(i.purchasePrice),
          roundMoney(Math.max(0, i.currentStock) * i.purchasePrice),
          i.storageLocation,
        ]),
      };
    }

    case 'wastage': {
      const movements = await StockMovement.find({
        createdAt: { $gte: start, $lte: end },
        type: 'wastage',
      })
        .populate('ingredientId', 'name unit')
        .sort({ createdAt: -1 })
        .lean();
      return {
        title: 'Wastage & Damage Report',
        period: { preset, startDate, endDate },
        columns: ['Date', 'Ingredient', 'Qty Lost', 'Unit', 'Cost Lost (BDT)', 'Reason'],
        rows: movements.map((m) => [
          toDhakaDateString(m.createdAt),
          m.ingredientId?.name || 'Ingredient',
          Math.abs(m.quantityChange),
          m.ingredientId?.unit || '',
          roundMoney(m.totalCost),
          m.reason,
        ]),
      };
    }

    case 'purchase': {
      const pos = await PurchaseOrder.find({
        createdAt: { $gte: start, $lte: end },
      })
        .populate('supplierId', 'name')
        .sort({ createdAt: -1 })
        .lean();
      return {
        title: 'Purchase Orders Report',
        period: { preset, startDate, endDate },
        columns: ['PO #', 'Invoice #', 'Date', 'Supplier', 'Status', 'Payment', 'Total (BDT)', 'Due (BDT)'],
        rows: pos.map((p) => [
          p.poNumber,
          p.invoiceNumber || '—',
          toDhakaDateString(p.createdAt),
          p.supplierId?.name || 'Supplier',
          p.status,
          p.paymentStatus,
          roundMoney(p.totalAmount),
          roundMoney(p.dueAmount),
        ]),
      };
    }

    case 'attendance': {
      const records = await Attendance.find({
        date: { $gte: startDate, $lte: endDate },
      })
        .populate('employeeId', 'name employeeCode department')
        .sort({ date: -1 })
        .lean();
      return {
        title: 'Employee Attendance Report',
        period: { preset, startDate, endDate },
        columns: ['Date', 'Emp Code', 'Employee', 'Department', 'Status', 'Late (min)', 'Worked (hrs)', 'OT (hrs)'],
        rows: records.map((r) => [
          r.date,
          r.employeeId?.employeeCode || '—',
          r.employeeId?.name || 'Employee',
          r.employeeId?.department || '—',
          r.status,
          r.lateMinutes || 0,
          roundMoney((r.workedMinutes || 0) / 60),
          roundMoney((r.overtimeMinutes || 0) / 60),
        ]),
      };
    }

    case 'employee_performance': {
      const agg = await Order.aggregate([
        { $match: { createdAt: { $gte: start, $lte: end }, status: { $nin: ['Cancelled', 'Refunded'] } } },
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
            staff: { $first: { $ifNull: [{ $arrayElemAt: ['$creator.name', 0] }, 'POS Staff'] } },
            ordersHandled: { $sum: 1 },
            salesGenerated: { $sum: '$totalAmount' },
          },
        },
        { $sort: { salesGenerated: -1 } },
      ]);
      return {
        title: 'Employee Sales Performance Report',
        period: { preset, startDate, endDate },
        columns: ['Staff Member', 'Orders Handled', 'Total Sales (BDT)', 'Avg Order Value (BDT)'],
        rows: agg.map((r) => [
          r.staff,
          r.ordersHandled,
          roundMoney(r.salesGenerated),
          r.ordersHandled > 0 ? roundMoney(r.salesGenerated / r.ordersHandled) : 0,
        ]),
      };
    }

    case 'payroll': {
      const monthFilter = query.periodMonth
        ? { periodMonth: query.periodMonth }
        : {
            createdAt: { $gte: start, $lte: end },
          };
      const payrolls = await Payroll.find(monthFilter)
        .populate('employeeId', 'name employeeCode department')
        .sort({ periodMonth: -1 })
        .lean();
      return {
        title: 'Payroll Report',
        period: { preset, startDate, endDate },
        columns: ['Payroll #', 'Month', 'Employee', 'Basic', 'Allowances', 'OT Pay', 'Deductions', 'Net Salary', 'Paid', 'Due', 'Status'],
        rows: payrolls.map((p) => [
          p.payrollNumber,
          p.periodMonth,
          p.employeeId?.name || 'Employee',
          roundMoney(p.basicSalary),
          roundMoney(p.allowances),
          roundMoney(p.overtimePay),
          roundMoney(p.deductions + p.advanceRecovery + p.loanRecovery + p.otherRecoveries),
          roundMoney(p.netSalary),
          roundMoney(p.paidAmount),
          roundMoney(p.dueAmount),
          p.paymentStatus,
        ]),
      };
    }

    default:
      throw new Error(`Unsupported report type: ${reportType}`);
  }
}

export async function buildExcelBuffer(reportData) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'BSS Restaurant RMS';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(reportData.title.slice(0, 31));
  sheet.addRow([reportData.title]);
  sheet.addRow([
    `Period: ${reportData.period.startDate} to ${reportData.period.endDate} (Asia/Dhaka)`,
  ]);
  sheet.addRow([]);

  const headerRow = sheet.addRow(reportData.columns);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFEA580C' },
    };
  });

  for (const row of reportData.rows) {
    sheet.addRow(row);
  }

  sheet.columns.forEach((col) => {
    col.width = 18;
  });

  return workbook.xlsx.writeBuffer();
}

export function buildPdfBuffer(reportData) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).fillColor('#EA580C').text('BSS Restaurant — Management Report');
    doc.fontSize(13).fillColor('#111827').text(reportData.title);
    doc
      .fontSize(9)
      .fillColor('#6B7280')
      .text(
        `Period: ${reportData.period.startDate} to ${reportData.period.endDate} (Asia/Dhaka) | Currency: BDT`
      );
    doc.moveDown(1);

    const colCount = Math.max(1, reportData.columns.length);
    const usableWidth = doc.page.width - 72;
    const colWidth = usableWidth / colCount;

    const drawRow = (cells, isHeader = false) => {
      const y = doc.y;
      if (y > doc.page.height - 50) {
        doc.addPage({ margin: 36, size: 'A4', layout: 'landscape' });
      }
      const rowY = doc.y;
      if (isHeader) {
        doc.rect(36, rowY - 2, usableWidth, 18).fill('#F3F4F6');
        doc.fillColor('#111827').font('Helvetica-Bold').fontSize(8);
      } else {
        doc.fillColor('#374151').font('Helvetica').fontSize(8);
      }
      cells.forEach((val, idx) => {
        doc.text(String(val ?? ''), 38 + idx * colWidth, rowY + 2, {
          width: colWidth - 4,
          ellipsis: true,
          lineBreak: false,
        });
      });
      doc.y = rowY + 18;
    };

    drawRow(reportData.columns, true);
    for (const row of reportData.rows) {
      drawRow(row, false);
    }

    if (reportData.rows.length === 0) {
      doc.moveDown(1).fontSize(10).fillColor('#6B7280').text('No records found for this period.');
    }

    doc.end();
  });
}
