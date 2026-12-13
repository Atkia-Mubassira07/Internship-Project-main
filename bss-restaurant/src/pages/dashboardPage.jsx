import { useEffect, useState, useCallback } from 'react';
import {
  TrendingUp,
  ShoppingCart,
  Users,
  Boxes,
  Wallet,
  AlertTriangle,
  Receipt,
  ClipboardList,
} from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatBDT, formatDhakaDateTime } from '../utils/formatters';
import { DateRangeFilter, StatusBadge, AlertBanner } from '../components/common/UiPrimitives';

const DONUT_RADIUS = 68;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

function DonutPanel({
  title,
  segments,
  centerValue,
  centerLabel,
  cardSurfaceClass,
  isDark,
}) {
  const total = segments.reduce((sum, s) => sum + (Number(s.value) || 0), 0);
  const firstPct = total > 0 ? ((Number(segments[0].value) || 0) / total) * 100 : 0;
  const firstLen = total > 0 ? (DONUT_CIRCUMFERENCE * firstPct) / 100 : 0;
  const secondLen = total > 0 ? DONUT_CIRCUMFERENCE - firstLen : 0;

  return (
    <section className={`rounded-xl border p-5 shadow-xs ${cardSurfaceClass}`} aria-label={title}>
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="mt-4 flex flex-col items-center">
        <div className="relative flex h-36 w-36 items-center justify-center rounded-full">
          <svg aria-hidden="true" viewBox="0 0 160 160" className="absolute inset-0 h-full w-full">
            <g transform="rotate(-90 80 80)">
              <circle
                cx="80"
                cy="80"
                r={DONUT_RADIUS}
                fill="none"
                stroke={isDark ? '#38415C' : '#E7E5E4'}
                strokeWidth="22"
              />
              {total > 0 && (
                <>
                  <circle
                    className="dashboard-chart-segment"
                    cx="80"
                    cy="80"
                    r={DONUT_RADIUS}
                    fill="none"
                    stroke={segments[0].color}
                    strokeWidth="22"
                    strokeDasharray={`${firstLen} ${DONUT_CIRCUMFERENCE}`}
                  />
                  <circle
                    className="dashboard-chart-segment"
                    cx="80"
                    cy="80"
                    r={DONUT_RADIUS}
                    fill="none"
                    stroke={segments[1].color}
                    strokeWidth="22"
                    strokeDasharray={`${secondLen} ${DONUT_CIRCUMFERENCE}`}
                    strokeDashoffset={-firstLen}
                  />
                </>
              )}
            </g>
          </svg>
          <div
            className={`relative z-10 flex h-[106px] w-[106px] flex-col items-center justify-center rounded-full ${
              isDark ? 'bg-[#293046]' : 'bg-white'
            }`}
          >
            <span className="text-base font-bold text-center leading-tight px-1">{centerValue}</span>
            <span className={`mt-0.5 text-[11px] ${isDark ? 'text-slate-300' : 'text-stone-500'}`}>
              {centerLabel}
            </span>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
          {segments.map((seg) => (
            <span key={seg.label} className="inline-flex items-center gap-1.5 text-xs">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: seg.color }} />
              <span className={isDark ? 'text-slate-200' : 'text-stone-600'}>
                {seg.label} ({seg.display ?? seg.value})
              </span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function DashboardPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { hasPermission } = useAuth();

  const [range, setRange] = useState({ preset: 'this_month', startDate: '', endDate: '' });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        preset: range.preset,
        ...(range.startDate ? { startDate: range.startDate } : {}),
        ...(range.endDate ? { endDate: range.endDate } : {}),
      }).toString();
      const res = await api.get(`/dashboard?${qs}`);
      setData(res.data);
    } catch (err) {
      setError(err.message);
    }
  }, [range]);

  useEffect(() => {
    const t = setTimeout(loadDashboard, 0);
    return () => clearTimeout(t);
  }, [loadDashboard]);

  const cardSurfaceClass = isDark
    ? 'border-[#333C56] bg-[#293046] text-white'
    : 'border-stone-100 bg-white text-stone-900';

  const canSeeFinancials = hasPermission('dashboard:financials');
  const today = data?.today || {};
  const monthly = data?.monthly || {};
  const workforce = data?.workforce || {};
  const inventory = data?.inventory || {};
  const ops = data?.operations || {};
  const chartSeries = data?.chartSeries || [];
  const maxChartVal = Math.max(1, ...chartSeries.flatMap((c) => [c.revenue || 0, c.expense || 0]));

  const kpis = [
    ...(canSeeFinancials
      ? [
          {
            title: "Today's Total Sales",
            value: formatBDT(today.totalSales || 0),
            sub: `${today.orderCount || 0} orders today`,
            icon: TrendingUp,
            color: 'text-emerald-600 bg-emerald-100',
          },
          {
            title: "Today's Expenses",
            value: formatBDT(today.totalExpenses || 0),
            sub: `Gross Profit: ${formatBDT(today.grossProfit || 0)}`,
            icon: Receipt,
            color: 'text-rose-600 bg-rose-100',
          },
          {
            title: "Today's Est. Net Profit",
            value: formatBDT(today.estimatedNetProfit || 0),
            sub: `Month Profit: ${formatBDT(monthly.profit || 0)}`,
            icon: Wallet,
            color: 'text-sky-600 bg-sky-100',
          },
          {
            title: 'Monthly Revenue / Exp',
            value: formatBDT(monthly.revenue || 0),
            sub: `Expenses: ${formatBDT(monthly.expenses || 0)}`,
            icon: TrendingUp,
            color: 'text-amber-600 bg-amber-100',
          },
        ]
      : []),
    {
      title: 'Employees / Working Now',
      value: `${workforce.totalEmployees || 0} / ${workforce.currentlyWorking || 0}`,
      sub: canSeeFinancials
        ? `Pending Salary: ${formatBDT(workforce.pendingSalaryPayments || 0)}`
        : 'Staff active today',
      icon: Users,
      color: 'text-indigo-600 bg-indigo-100',
    },
    {
      title: 'Inventory Valuation',
      value: formatBDT(inventory.totalValue || 0),
      sub: `${inventory.lowStockCount || 0} low-stock ingredient(s)`,
      icon: Boxes,
      color: 'text-teal-600 bg-teal-100',
    },
    {
      title: 'Pending Customer Orders',
      value: String(ops.pendingCustomerOrders || 0),
      sub: `Tables Available: ${ops.tablesAvailable || 0}/${ops.tablesTotal || 0}`,
      icon: ShoppingCart,
      color: 'text-orange-600 bg-orange-100',
    },
    {
      title: 'Pending Purchase Orders',
      value: String(ops.pendingPurchaseOrders || 0),
      sub: `Menu Items: ${ops.menuItemsCount || 0}`,
      icon: ClipboardList,
      color: 'text-purple-600 bg-purple-100',
    },
  ];

  const topFoods = data?.bestSellingFoods || [];
  const maxFoodRev = Math.max(1, ...topFoods.map((f) => f.revenue || 0));

  return (
    <div
      className={`theme-accent-controls animate-slide-fade mx-auto max-w-[1440px] space-y-6 ${
        isDark ? 'theme-dark' : ''
      }`}
      style={{ '--theme-accent': theme.primary }}
    >
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className={`text-[24px] sm:text-[28px] font-semibold tracking-tight ${isDark ? 'text-white' : 'text-stone-900'}`}>
            Restaurant Operations Dashboard
          </h1>
          <p className={`mt-0.5 text-xs ${isDark ? 'text-slate-300' : 'text-stone-600'}`}>
            Real-time metrics from MongoDB Atlas • Period: {data?.period?.startDate || '—'} to {data?.period?.endDate || '—'}
          </p>
        </div>

        <DateRangeFilter {...range} onChange={setRange} isDark={isDark} />
      </div>

      <AlertBanner type="error" message={error} onDismiss={() => setError('')} />

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((card) => {
          const IconComp = card.icon;
          return (
            <div
              key={card.title}
              className={`rounded-xl border p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${cardSurfaceClass}`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold opacity-80">{card.title}</span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.color}`}>
                  <IconComp className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-xl font-bold">{card.value}</div>
              <div className="mt-1 text-[11px] opacity-70">{card.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Revenue & Expense Comparison Chart */}
        {canSeeFinancials && (
          <div className={`rounded-xl border p-5 shadow-xs lg:col-span-6 ${cardSurfaceClass}`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold">Revenue vs Operating Expenses</h2>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: theme.primary }} /> Revenue
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-400" /> Expense
                </span>
              </div>
            </div>
            {chartSeries.length === 0 ? (
              <p className="py-14 text-center text-xs opacity-60">No financial activity recorded in this period.</p>
            ) : (
              <div className="flex h-48 items-end gap-2 overflow-x-auto pb-2 pt-4">
                {chartSeries.slice(-14).map((pt) => {
                  const revH = Math.max(4, Math.round((pt.revenue / maxChartVal) * 140));
                  const expH = Math.max(4, Math.round((pt.expense / maxChartVal) * 140));
                  return (
                    <div key={pt.date} className="flex flex-1 min-w-[36px] flex-col items-center gap-1">
                      <div className="flex items-end gap-1 h-[145px]">
                        <div
                          title={`Revenue: ${formatBDT(pt.revenue)}`}
                          className="w-3 rounded-t transition-all"
                          style={{ height: `${revH}px`, backgroundColor: theme.primary }}
                        />
                        <div
                          title={`Expense: ${formatBDT(pt.expense)}`}
                          className="w-3 rounded-t bg-rose-400 transition-all"
                          style={{ height: `${expH}px` }}
                        />
                      </div>
                      <span className="text-[10px] opacity-65">{pt.date.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className={canSeeFinancials ? 'lg:col-span-3' : 'lg:col-span-6'}>
          <DonutPanel
            title="Table Status"
            segments={[
              { label: 'Available', value: ops.tablesAvailable || 0, color: '#16A34A' },
              { label: 'Occupied / Reserved', value: (ops.tablesOccupied || 0) + (ops.tablesReserved || 0), color: theme.primary },
            ]}
            centerValue={ops.tablesTotal || 0}
            centerLabel="Tables"
            cardSurfaceClass={cardSurfaceClass}
            isDark={isDark}
          />
        </div>

        {canSeeFinancials && (
          <div className="lg:col-span-3">
            <DonutPanel
              title="Period Sales vs Expenses"
              segments={[
                { label: 'Expenses', value: data?.selectedPeriod?.expenses || 0, display: formatBDT(data?.selectedPeriod?.expenses || 0, false), color: '#FB7185' },
                { label: 'Net Sales', value: data?.selectedPeriod?.sales || 0, display: formatBDT(data?.selectedPeriod?.sales || 0, false), color: theme.primary },
              ]}
              centerValue={formatBDT(data?.selectedPeriod?.sales || 0, false)}
              centerLabel="Period Sales"
              cardSurfaceClass={cardSurfaceClass}
              isDark={isDark}
            />
          </div>
        )}
      </div>

      {/* Bottom Row: Best Selling Foods, Low Stock Ingredients, Recent Transactions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Recent Transactions */}
        <div className={`rounded-xl border p-5 shadow-xs lg:col-span-5 ${cardSurfaceClass}`}>
          <h2 className="mb-3 text-sm font-bold">Recent Transactions</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2 px-2">Txn / Order</th>
                  <th className="py-2 px-2">Method</th>
                  <th className="py-2 px-2">Type</th>
                  <th className="py-2 px-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {(data?.recentTransactions || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center opacity-60">No transactions in this period.</td>
                  </tr>
                ) : (
                  data.recentTransactions.map((tx) => (
                    <tr key={tx._id}>
                      <td className="py-2 px-2">
                        <div className="font-semibold">{tx.orderId?.orderNumber || tx.transactionNumber}</div>
                        <div className="text-[10px] opacity-65">{formatDhakaDateTime(tx.createdAt)}</div>
                      </td>
                      <td className="py-2 px-2 uppercase">{tx.paymentMethod}</td>
                      <td className="py-2 px-2">
                        <StatusBadge
                          label={tx.type === 'refund' ? 'Refund' : 'Sale'}
                          tone={tx.type === 'refund' ? 'red' : 'green'}
                          isDark={isDark}
                        />
                      </td>
                      <td className="py-2 px-2 text-right font-bold">
                        {tx.type === 'refund' ? `-${formatBDT(tx.amount)}` : formatBDT(tx.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Best Selling Foods */}
        <div className={`rounded-xl border p-5 shadow-xs lg:col-span-4 ${cardSurfaceClass}`}>
          <h2 className="mb-3 text-sm font-bold">Best-Selling Food Items</h2>
          <div className="space-y-3">
            {topFoods.length === 0 ? (
              <p className="py-8 text-center text-xs opacity-60">No sales data for this period.</p>
            ) : (
              topFoods.map((food, idx) => (
                <div key={food._id} className="text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>#{idx + 1} {food.name} ({food.sold} sold)</span>
                    <span className="text-emerald-600">{formatBDT(food.revenue)}</span>
                  </div>
                  <div className={`mt-1.5 h-2 rounded-full overflow-hidden ${isDark ? 'bg-[#38415C]' : 'bg-stone-100'}`}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.round((food.revenue / maxFoodRev) * 100)}%`,
                        backgroundColor: theme.primary,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Low Stock Ingredients */}
        <div className={`rounded-xl border p-5 shadow-xs lg:col-span-3 ${cardSurfaceClass}`}>
          <h2 className="mb-3 text-sm font-bold flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-500" /> Low-Stock Ingredients
          </h2>
          <div className="space-y-2 text-xs">
            {(inventory.lowStockIngredients || []).length === 0 ? (
              <p className="py-8 text-center opacity-60">All stock levels are healthy.</p>
            ) : (
              inventory.lowStockIngredients.map((ing) => (
                <div key={ing._id} className="flex items-center justify-between rounded border border-stone-200 px-3 py-2">
                  <div>
                    <div className="font-semibold">{ing.name}</div>
                    <div className="text-[11px] opacity-65">Min: {ing.minimumStock} {ing.unit}</div>
                  </div>
                  <StatusBadge
                    label={`${ing.currentStock} ${ing.unit}`}
                    tone={ing.currentStock <= 0 ? 'red' : 'amber'}
                    isDark={isDark}
                  />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
