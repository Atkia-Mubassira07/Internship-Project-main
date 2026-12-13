import { useState, useEffect, useCallback, useRef } from 'react';
import { Receipt, Plus, Repeat, Check, CloudUpload, ExternalLink } from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatBDT, formatDhakaDate, getTodayDhakaISO } from '../utils/formatters';
import {
  PageBanner,
  Modal,
  StatusBadge,
  DateRangeFilter,
  AlertBanner,
} from '../components/common/UiPrimitives';

const EXPENSE_CATEGORIES = [
  'Employee salaries',
  'Employee advances',
  'Rent',
  'Electricity',
  'Gas',
  'Water',
  'Internet',
  'Food and ingredients',
  'Transportation',
  'Maintenance',
  'Equipment purchases',
  'Cleaning supplies',
  'Marketing',
  'Packaging',
  'Delivery costs',
  'Miscellaneous expenses',
];

export default function ExpensesPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { hasPermission } = useAuth();
  const fileInputRef = useRef(null);

  const [tab, setTab] = useState('expenses');
  const [expenses, setExpenses] = useState([]);
  const [recurring, setRecurring] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [range, setRange] = useState({ preset: 'this_month', startDate: '', endDate: '' });

  const [expModal, setExpModal] = useState(null);
  const [recModal, setRecModal] = useState(null);
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const loadData = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        category: categoryFilter,
        preset: range.preset,
        ...(range.startDate ? { startDate: range.startDate } : {}),
        ...(range.endDate ? { endDate: range.endDate } : {}),
      }).toString();
      const res = await api.get(`/expenses?${qs}`);
      setExpenses(res.items || []);
      setRecurring(res.recurringTemplates || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, [categoryFilter, range]);

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleUploadReceipt = async (file) => {
    if (!file) return;
    try {
      const res = await api.uploadFile(file);
      setExpModal((prev) => ({ ...prev, attachmentUrl: res.url }));
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleCreateExpense = async (e) => {
    e.preventDefault();
    try {
      await api.post('/expenses', {
        ...expModal,
        amount: Number(expModal.amount),
      });
      setExpModal(null);
      setNotice({ type: 'success', text: 'Expense recorded.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleCreateRecurring = async (e) => {
    e.preventDefault();
    try {
      await api.post('/recurring-expenses', {
        ...recModal,
        amount: Number(recModal.amount),
        dayOfMonth: Number(recModal.dayOfMonth) || 1,
      });
      setRecModal(null);
      setNotice({ type: 'success', text: 'Recurring expense schedule created.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleRunRecurring = async () => {
    try {
      const res = await api.post('/recurring-expenses/run');
      setNotice({
        type: 'success',
        text: `Recurring check complete: generated ${res.generatedCount} due expense(s).`,
      });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleStatusUpdate = async (id, patch) => {
    try {
      await api.patch(`/expenses/${id}/status`, patch);
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const totalShown = expenses
    .filter((e) => e.approvalStatus !== 'Rejected' && e.paymentStatus !== 'Cancelled')
    .reduce((s, e) => s + (e.amount || 0), 0);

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
        icon={Receipt}
        title="Expense Management"
        description="Track daily operational bills, salary payouts, recurring rent/utility schedules, and receipt attachments."
        theme={theme}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('expenses')}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'expenses' ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
              }`}
              style={tab === 'expenses' ? { backgroundColor: theme.primary } : undefined}
            >
              Expenses ({expenses.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('recurring')}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'recurring' ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
              }`}
              style={tab === 'recurring' ? { backgroundColor: theme.primary } : undefined}
            >
              <Repeat className="inline h-3.5 w-3.5 mr-1" /> Recurring ({recurring.length})
            </button>
            {hasPermission('expenses:create') && (
              <button
                type="button"
                onClick={() =>
                  setExpModal({
                    category: 'Electricity',
                    description: '',
                    amount: '',
                    date: getTodayDhakaISO(),
                    paymentMethod: 'cash',
                    vendorOrRecipient: '',
                    paymentStatus: 'Paid',
                    approvalStatus: 'Approved',
                    attachmentUrl: '',
                  })
                }
                className="inline-flex items-center gap-1 rounded-md px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.primary }}
              >
                <Plus className="h-4 w-4" /> Add Expense
              </button>
            )}
          </div>
        }
      />

      <AlertBanner
        type={notice.type}
        message={notice.text}
        onDismiss={() => setNotice({ type: 'info', text: '' })}
      />

      {tab === 'expenses' ? (
        <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <DateRangeFilter {...range} onChange={setRange} isDark={isDark} />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
              >
                <option value="All">All Categories</option>
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="text-xs font-bold">
              Period Total: <span style={{ color: theme.primary }}>{formatBDT(totalShown)}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2.5 px-3">Expense # / Date</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Description & Vendor</th>
                  <th className="py-2.5 px-3">Method</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Approval</th>
                  <th className="py-2.5 px-3">Payment</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {expenses.map((exp) => (
                  <tr key={exp._id}>
                    <td className="py-3 px-3">
                      <div className="font-bold">{exp.expenseNumber}</div>
                      <div className="text-[11px] opacity-65">{formatDhakaDate(exp.date)}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div>{exp.category}</div>
                      <div className="text-[11px] opacity-65 uppercase">{exp.sourceType}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div>{exp.description}</div>
                      {exp.vendorOrRecipient && <div className="text-[11px] opacity-65">To: {exp.vendorOrRecipient}</div>}
                    </td>
                    <td className="py-3 px-3 uppercase">{exp.paymentMethod}</td>
                    <td className="py-3 px-3 font-bold">{formatBDT(exp.amount)}</td>
                    <td className="py-3 px-3">
                      <StatusBadge label={exp.approvalStatus} tone={exp.approvalStatus === 'Approved' ? 'green' : exp.approvalStatus === 'Rejected' ? 'red' : 'amber'} isDark={isDark} />
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge label={exp.paymentStatus} tone={exp.paymentStatus === 'Paid' ? 'green' : 'amber'} isDark={isDark} />
                    </td>
                    <td className="py-3 px-3 text-right space-x-1">
                      {exp.attachmentUrl && (
                        <a href={exp.attachmentUrl} target="_blank" rel="noreferrer" className="inline-flex rounded p-1.5 hover:bg-stone-100" title="View Receipt">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {exp.approvalStatus === 'Pending' && hasPermission('expenses:approve') && (
                        <button type="button" onClick={() => handleStatusUpdate(exp._id, { approvalStatus: 'Approved' })} className="rounded bg-sky-600 p-1 text-white cursor-pointer" title="Approve">
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {exp.paymentStatus === 'Unpaid' && exp.approvalStatus === 'Approved' && hasPermission('expenses:pay') && (
                        <button type="button" onClick={() => handleStatusUpdate(exp._id, { paymentStatus: 'Paid' })} className="rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer">
                          Mark Paid
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
          <div className="mb-4 flex justify-between items-center">
            <h2 className="text-base font-bold">Recurring Bills & Scheduled Expenses</h2>
            {hasPermission('expenses:create') && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleRunRecurring}
                  className="inline-flex items-center gap-1 rounded border border-stone-300 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Repeat className="h-3.5 w-3.5" /> Generate Due Bills Now
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRecModal({
                      title: '',
                      category: 'Rent',
                      amount: '',
                      frequency: 'monthly',
                      dayOfMonth: 1,
                      paymentMethod: 'bank',
                      vendorOrRecipient: '',
                    })
                  }
                  className="inline-flex items-center gap-1 rounded px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: theme.primary }}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Recurring Template
                </button>
              </div>
            )}
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200">
                <th className="py-2.5 px-3">Title</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Frequency / Day</th>
                <th className="py-2.5 px-3">Amount</th>
                <th className="py-2.5 px-3">Last Generated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {recurring.map((r) => (
                <tr key={r._id}>
                  <td className="py-2.5 px-3 font-semibold">{r.title}</td>
                  <td className="py-2.5 px-3">{r.category}</td>
                  <td className="py-2.5 px-3 capitalize">{r.frequency} (Day {r.dayOfMonth})</td>
                  <td className="py-2.5 px-3 font-bold">{formatBDT(r.amount)}</td>
                  <td className="py-2.5 px-3">{r.lastGeneratedPeriod || 'Not yet'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {expModal && (
        <Modal title="Record Expense" theme={theme} onClose={() => setExpModal(null)}>
          <form onSubmit={handleCreateExpense} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Category *</label>
                <select value={expModal.category} onChange={(e) => setExpModal({ ...expModal, category: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
                  {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Amount (BDT) *</label>
                <input type="number" step="0.01" min="0.01" required value={expModal.amount} onChange={(e) => setExpModal({ ...expModal, amount: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold mb-1">Description *</label>
                <input type="text" required value={expModal.description} onChange={(e) => setExpModal({ ...expModal, description: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Date</label>
                <input type="date" value={expModal.date} onChange={(e) => setExpModal({ ...expModal, date: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Payment Method</label>
                <select value={expModal.paymentMethod} onChange={(e) => setExpModal({ ...expModal, paymentMethod: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
                  <option value="cash">Cash</option>
                  <option value="bank">Bank Transfer</option>
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="card">Card</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Vendor / Recipient</label>
                <input type="text" value={expModal.vendorOrRecipient} onChange={(e) => setExpModal({ ...expModal, vendorOrRecipient: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Payment Status</label>
                <select value={expModal.paymentStatus} onChange={(e) => setExpModal({ ...expModal, paymentStatus: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
                  <option value="Paid">Paid</option>
                  <option value="Unpaid">Unpaid (Accounts Payable)</option>
                </select>
              </div>
            </div>
            <div>
              <input ref={fileInputRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => handleUploadReceipt(e.target.files?.[0])} />
              <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-1.5 rounded border border-dashed border-stone-300 px-3 py-2 cursor-pointer">
                <CloudUpload className="h-4 w-4" /> Attach Receipt / Invoice {expModal.attachmentUrl ? '(Uploaded)' : ''}
              </button>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setExpModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Save Expense</button>
            </div>
          </form>
        </Modal>
      )}

      {recModal && (
        <Modal title="New Recurring Expense Schedule" theme={theme} onClose={() => setRecModal(null)} maxWidth="max-w-md">
          <form onSubmit={handleCreateRecurring} className="space-y-3 text-xs">
            <input type="text" required placeholder="Title (e.g., Monthly Electricity Bill)" value={recModal.title} onChange={(e) => setRecModal({ ...recModal, title: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <select value={recModal.category} onChange={(e) => setRecModal({ ...recModal, category: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input type="number" required min="1" placeholder="Amount (BDT)" value={recModal.amount} onChange={(e) => setRecModal({ ...recModal, amount: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={recModal.frequency} onChange={(e) => setRecModal({ ...recModal, frequency: e.target.value })} className="rounded border border-stone-300 px-3 py-2 text-sm">
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
              </select>
              <input type="number" min="1" max="28" value={recModal.dayOfMonth} onChange={(e) => setRecModal({ ...recModal, dayOfMonth: e.target.value })} placeholder="Day of month" className="rounded border border-stone-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRecModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Create Template</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
