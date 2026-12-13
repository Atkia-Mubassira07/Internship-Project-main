import { useState, useEffect, useCallback } from 'react';
import { TrendingUp } from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { formatBDT } from '../utils/formatters';
import { PageBanner, DateRangeFilter, AlertBanner } from '../components/common/UiPrimitives';

export default function FinancePage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);

  const [range, setRange] = useState({ preset: 'this_month', startDate: '', endDate: '' });
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState('');

  const loadFinance = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        preset: range.preset,
        ...(range.startDate ? { startDate: range.startDate } : {}),
        ...(range.endDate ? { endDate: range.endDate } : {}),
      }).toString();
      const res = await api.get(`/finance/overview?${qs}`);
      setOverview(res.overview);
    } catch (err) {
      setError(err.message);
    }
  }, [range]);

  useEffect(() => {
    const t = setTimeout(loadFinance, 0);
    return () => clearTimeout(t);
  }, [loadFinance]);

  const cardClass = isDark
    ? 'border-[#333C56] bg-[#293046] text-white'
    : 'border-stone-200 bg-white text-stone-900';

  const pnl = overview?.pnl || {};
  const cash = overview?.cashFlow || {};
  const liab = overview?.liabilities || {};

  return (
    <div
      className={`theme-accent-controls animate-slide-fade mx-auto max-w-[1440px] space-y-5 ${
        isDark ? 'theme-dark' : ''
      }`}
      style={{ '--theme-accent': theme.primary }}
    >
      <PageBanner
        icon={TrendingUp}
        title="Revenue & Financial Accounting"
        description="Profit & Loss statement, cash flow reconciliation, accounts payable, payroll & supplier liabilities."
        theme={theme}
        actions={<DateRangeFilter {...range} onChange={setRange} isDark={isDark} />}
      />

      <AlertBanner type="error" message={error} onDismiss={() => setError('')} />

      {overview && (
        <>
          {/* Top P&L & Cash Flow Cards */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* P&L Waterfall */}
            <div className={`rounded-xl border p-5 shadow-xs space-y-2.5 text-xs ${cardClass}`}>
              <h2 className="text-base font-bold mb-3">Profit & Loss Statement</h2>
              <div className="flex justify-between"><span>Total Revenue (Gross Sales)</span><span className="font-semibold">{formatBDT(pnl.totalRevenue)}</span></div>
              <div className="flex justify-between text-red-500"><span>Less: Discounts</span><span>-{formatBDT(pnl.discounts)}</span></div>
              <div className="flex justify-between text-red-500"><span>Less: Refunds</span><span>-{formatBDT(pnl.refunds)}</span></div>
              <div className="flex justify-between border-t border-stone-200 pt-2 font-bold"><span>Net Sales</span><span>{formatBDT(pnl.netSales)}</span></div>
              <div className="flex justify-between text-amber-600"><span>Less: Cost of Goods Sold (COGS)</span><span>-{formatBDT(pnl.costOfGoodsSold)}</span></div>
              <div className="flex justify-between border-t border-stone-200 pt-2 font-bold"><span>Gross Profit</span><span>{formatBDT(pnl.grossProfit)}</span></div>
              <div className="flex justify-between text-red-500"><span>Less: Operating Expenses</span><span>-{formatBDT(pnl.operatingExpenses)}</span></div>
              <div className="flex justify-between border-t-2 border-stone-300 pt-2 text-sm font-extrabold">
                <span>Operating Profit</span>
                <span className={pnl.operatingProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                  {formatBDT(pnl.operatingProfit)}
                </span>
              </div>
              <div className="flex justify-between pt-2 text-[11px] opacity-70">
                <span>VAT Collected (Tax Liability)</span>
                <span>{formatBDT(pnl.taxCollected)}</span>
              </div>
            </div>

            {/* Cash Flow Distinction */}
            <div className={`rounded-xl border p-5 shadow-xs space-y-2.5 text-xs ${cardClass}`}>
              <h2 className="text-base font-bold mb-3">Cash Flow Reconciliation</h2>
              <p className="text-[11px] opacity-70 mb-2">
                Separates accrual sales/expenses from actual cash inflows and outflows.
              </p>
              <div className="flex justify-between"><span>Sales Recorded (Total Billed)</span><span className="font-semibold">{formatBDT(cash.salesRecorded)}</span></div>
              <div className="flex justify-between text-emerald-600"><span>Cash Received from Sales</span><span className="font-semibold">{formatBDT(cash.cashReceived)}</span></div>
              <div className="flex justify-between text-red-500"><span>Cash Refunded</span><span>-{formatBDT(cash.cashRefunded)}</span></div>
              <div className="flex justify-between border-t border-stone-200 pt-2 font-bold"><span>Net Cash Inflow</span><span>{formatBDT(cash.netCashInflow)}</span></div>
              <div className="flex justify-between"><span>Operating Expenses Incurred</span><span>{formatBDT(cash.expensesIncurred)}</span></div>
              <div className="flex justify-between text-red-500"><span>Actual Cash Payments Made</span><span>-{formatBDT(cash.actualPaymentsMade)}</span></div>
              <div className="flex justify-between border-t-2 border-stone-300 pt-2 text-sm font-extrabold">
                <span>Net Cash Flow</span>
                <span style={{ color: theme.primary }}>{formatBDT(cash.netCashFlow)}</span>
              </div>
            </div>

            {/* Liabilities & Assets */}
            <div className={`rounded-xl border p-5 shadow-xs space-y-2.5 text-xs ${cardClass}`}>
              <h2 className="text-base font-bold mb-3">Liabilities & Receivables</h2>
              <div className="flex justify-between"><span>Supplier Accounts Payable</span><span className="font-bold text-amber-600">{formatBDT(liab.supplierPayables)}</span></div>
              <div className="flex justify-between"><span>Unpaid Operating Bills</span><span className="font-bold text-amber-600">{formatBDT(liab.accountsPayableExpenses)}</span></div>
              <div className="flex justify-between">
                <span>Outstanding Payroll ({liab.unpaidPayrollCount})</span>
                <span className="font-bold text-amber-600">{formatBDT(liab.outstandingPayroll)}</span>
              </div>
              <div className="flex justify-between border-t border-stone-200 pt-2">
                <span>Customer Due Receivables ({liab.outstandingCustomerOrderCount})</span>
                <span className="font-bold text-sky-600">{formatBDT(liab.outstandingCustomerPayments)}</span>
              </div>
              <div className="flex justify-between border-t border-stone-200 pt-2">
                <span>Current Inventory Asset Value</span>
                <span className="font-bold text-emerald-600">{formatBDT(overview.inventoryValue)}</span>
              </div>
            </div>
          </div>

          {/* Breakdowns */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className={`rounded-xl border p-5 shadow-xs text-xs ${cardClass}`}>
              <h3 className="text-sm font-bold mb-3">Sales by Payment Method</h3>
              <div className="space-y-2">
                {(overview.salesByPaymentMethod || []).map((m) => (
                  <div key={m._id} className="flex justify-between border-b border-stone-100 pb-1.5">
                    <span className="uppercase font-medium">{m._id} ({m.count})</span>
                    <span className="font-bold">{formatBDT(m.amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className={`rounded-xl border p-5 shadow-xs text-xs ${cardClass}`}>
              <h3 className="text-sm font-bold mb-3">Top Revenue Food Items</h3>
              <div className="space-y-2">
                {(overview.salesByFood || []).slice(0, 8).map((f) => (
                  <div key={f._id} className="flex justify-between border-b border-stone-100 pb-1.5">
                    <span>{f.name} (×{f.qtySold})</span>
                    <span className="font-bold">{formatBDT(f.revenue)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className={`rounded-xl border p-5 shadow-xs text-xs ${cardClass}`}>
              <h3 className="text-sm font-bold mb-3">Expenses by Category</h3>
              <div className="space-y-2">
                {(overview.expensesByCategory || []).map((c) => (
                  <div key={c.category} className="flex justify-between border-b border-stone-100 pb-1.5">
                    <span>{c.category}</span>
                    <span className="font-bold">{formatBDT(c.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
