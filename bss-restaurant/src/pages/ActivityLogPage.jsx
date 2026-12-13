import { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { formatDhakaDateTime } from '../utils/formatters';
import { PageBanner, StatusBadge, AlertBanner } from '../components/common/UiPrimitives';

const MODULES = [
  'All',
  'Authentication',
  'Orders',
  'POS',
  'Tables',
  'Menu',
  'Recipes',
  'Inventory',
  'Suppliers',
  'Purchases',
  'Employees',
  'Attendance',
  'Payroll',
  'Expenses',
  'Users',
  'Roles',
  'Settings',
];

export default function ActivityLogPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);

  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [moduleFilter, setModuleFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '25',
        module: moduleFilter,
        search,
      }).toString();
      const res = await api.get(`/admin/audit-logs?${qs}`);
      setLogs(res.items || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message);
    }
  }, [page, moduleFilter, search]);

  useEffect(() => {
    const t = setTimeout(loadLogs, 0);
    return () => clearTimeout(t);
  }, [loadLogs]);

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
        icon={ShieldCheck}
        title="System Audit Logs"
        description="Immutable audit trail tracking user actions, financial mutations, stock adjustments, and permission changes."
        theme={theme}
      />

      <AlertBanner type="error" message={error} onDismiss={() => setError('')} />

      <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search user, action, details..."
            className="page-search w-64 rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
          />
          <select
            value={moduleFilter}
            onChange={(e) => {
              setModuleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
          >
            {MODULES.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200">
                <th className="py-2.5 px-3">Timestamp (Dhaka)</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3">Module</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Details / Value Changes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {logs.map((log) => (
                <tr key={log._id}>
                  <td className="py-2.5 px-3 whitespace-nowrap">{formatDhakaDateTime(log.createdAt)}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold">{log.actorName}</div>
                    <div className="text-[11px] opacity-65">{log.actorEmail || log.actorRole}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusBadge label={log.module} tone="blue" isDark={isDark} />
                  </td>
                  <td className="py-2.5 px-3 font-semibold">{log.action}</td>
                  <td className="py-2.5 px-3">
                    <div>{log.details}</div>
                    {(log.previousValue || log.newValue) && (
                      <div className="mt-1 font-mono text-[10px] opacity-70">
                        {log.previousValue ? `Prev: ${JSON.stringify(log.previousValue)} ` : ''}
                        {log.newValue ? `→ New: ${JSON.stringify(log.newValue)}` : ''}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs">
          <span>Page {pagination.page} of {pagination.totalPages} ({pagination.total} entries)</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded border p-1.5 disabled:opacity-40 cursor-pointer">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded border p-1.5 disabled:opacity-40 cursor-pointer">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
