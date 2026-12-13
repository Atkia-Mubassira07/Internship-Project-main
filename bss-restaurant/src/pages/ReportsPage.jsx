import { useState, useEffect, useCallback } from 'react';
import { FileBarChart2, FileSpreadsheet, FileText } from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { PageBanner, DateRangeFilter, AlertBanner } from '../components/common/UiPrimitives';

const FINANCIAL_REPORTS = [
  { id: 'daily_revenue', label: 'Daily Revenue Report' },
  { id: 'monthly_revenue', label: 'Monthly Revenue Report' },
  { id: 'daily_expense', label: 'Daily Expense Report' },
  { id: 'monthly_expense', label: 'Monthly Expense Report' },
  { id: 'profit_loss', label: 'Profit & Loss Report' },
  { id: 'cash_flow', label: 'Cash Flow Report' },
  { id: 'salary_expense', label: 'Salary Expense Report' },
  { id: 'supplier_payment', label: 'Supplier Payment Report' },
  { id: 'outstanding_liabilities', label: 'Outstanding Liabilities Report' },
];

const OPERATIONAL_REPORTS = [
  { id: 'daily_orders', label: 'Daily Orders Report' },
  { id: 'monthly_orders', label: 'Monthly Orders Report' },
  { id: 'best_selling', label: 'Best-Selling Products' },
  { id: 'low_selling', label: 'Low-Selling Products' },
  { id: 'inventory', label: 'Inventory Valuation Report' },
  { id: 'wastage', label: 'Wastage Report' },
  { id: 'purchase', label: 'Purchase Orders Report' },
  { id: 'attendance', label: 'Employee Attendance Report' },
  { id: 'employee_performance', label: 'Employee Performance Report' },
  { id: 'payroll', label: 'Payroll Report' },
];

export default function ReportsPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { hasPermission } = useAuth();

  const canFinancial = hasPermission('reports:financial');
  const availableReports = canFinancial
    ? [...FINANCIAL_REPORTS, ...OPERATIONAL_REPORTS]
    : OPERATIONAL_REPORTS;

  const [reportType, setReportType] = useState(availableReports[0]?.id || 'daily_orders');
  const [range, setRange] = useState({ preset: 'this_month', startDate: '', endDate: '' });
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        preset: range.preset,
        ...(range.startDate ? { startDate: range.startDate } : {}),
        ...(range.endDate ? { endDate: range.endDate } : {}),
      }).toString();
      const res = await api.get(`/reports/${reportType}?${qs}`);
      setReport(res.report);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [reportType, range]);

  useEffect(() => {
    const t = setTimeout(loadReport, 0);
    return () => clearTimeout(t);
  }, [loadReport]);

  const handleExport = async (format) => {
    try {
      const qs = new URLSearchParams({
        format,
        preset: range.preset,
        ...(range.startDate ? { startDate: range.startDate } : {}),
        ...(range.endDate ? { endDate: range.endDate } : {}),
      }).toString();
      await api.downloadFile(
        `/reports/${reportType}/export?${qs}`,
        `bss-${reportType}-${range.preset}.${format}`
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const cardClass = isDark
    ? 'border-[#333C56] bg-[#293046] text-white'
    : 'border-stone-200 bg-white text-stone-900';

  return (
    <div
      className={`theme-accent-controls animate-slide-fade mx-auto max-w-[1440px] space-y-5 ${
        isDark ? 'theme-dark' : ''
      }`}
      style={{ '--theme-accent': theme.primary }}
    >
      <PageBanner
        icon={FileBarChart2}
        title="Reports & Analytics"
        description="Generate real-time financial and operational reports with date filtering and PDF / Excel exports."
        theme={theme}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DateRangeFilter {...range} onChange={setRange} isDark={isDark} />
            <button
              type="button"
              onClick={() => handleExport('xlsx')}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" /> Export Excel
            </button>
            <button
              type="button"
              onClick={() => handleExport('pdf')}
              className="inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: theme.primary }}
            >
              <FileText className="h-4 w-4" /> Export PDF
            </button>
          </div>
        }
      />

      <AlertBanner type="error" message={error} onDismiss={() => setError('')} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className={`rounded-xl border p-4 shadow-xs lg:col-span-3 space-y-4 ${cardClass}`}>
          {canFinancial && (
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-wider opacity-65 mb-2">
                Financial Reports
              </h3>
              <div className="space-y-1">
                {FINANCIAL_REPORTS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setReportType(r.id)}
                    className={`w-full rounded-lg px-3 py-2 text-left text-xs font-medium cursor-pointer ${
                      reportType === r.id ? 'text-white font-semibold' : 'hover:bg-stone-100'
                    }`}
                    style={reportType === r.id ? { backgroundColor: theme.primary } : undefined}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider opacity-65 mb-2">
              Operational Reports
            </h3>
            <div className="space-y-1">
              {OPERATIONAL_REPORTS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setReportType(r.id)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-xs font-medium cursor-pointer ${
                    reportType === r.id ? 'text-white font-semibold' : 'hover:bg-stone-100'
                  }`}
                  style={reportType === r.id ? { backgroundColor: theme.primary } : undefined}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={`theme-table-card rounded-xl border p-5 shadow-xs lg:col-span-9 ${cardClass}`}>
          {report && (
            <>
              <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3">
                <div>
                  <h2 className="text-base font-bold">{report.title}</h2>
                  <p className="text-[11px] opacity-70">
                    Period: {report.period?.startDate} to {report.period?.endDate} (Asia/Dhaka)
                  </p>
                </div>
                <span className="text-xs font-semibold opacity-70">{report.rows.length} rows</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-stone-200">
                      {report.columns.map((col) => (
                        <th key={col} className="py-2.5 px-3 font-semibold">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {report.rows.length === 0 ? (
                      <tr>
                        <td colSpan={report.columns.length} className="py-10 text-center opacity-60">
                          No data recorded for the selected date range.
                        </td>
                      </tr>
                    ) : (
                      report.rows.map((row, idx) => (
                        <tr key={idx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="py-2.5 px-3">
                              {typeof cell === 'number'
                                ? cell.toLocaleString('en-BD', { maximumFractionDigits: 2 })
                                : cell}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
