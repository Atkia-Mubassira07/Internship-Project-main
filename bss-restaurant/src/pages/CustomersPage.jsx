import { useState, useEffect, useCallback } from 'react';
import { Users, Plus, History, MessageSquarePlus } from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatBDT, formatDhakaDateTime } from '../utils/formatters';
import { PageBanner, Modal, StatusBadge, AlertBanner } from '../components/common/UiPrimitives';

export default function CustomersPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { hasPermission } = useAuth();

  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [custModal, setCustModal] = useState(null);
  const [historyModal, setHistoryModal] = useState(null);
  const [feedbackModal, setFeedbackModal] = useState(null);
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const loadCustomers = useCallback(async () => {
    try {
      const res = await api.get(`/customers?search=${encodeURIComponent(search)}`);
      setCustomers(res.customers || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadCustomers, 0);
    return () => clearTimeout(t);
  }, [loadCustomers]);

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    try {
      await api.post('/customers', custModal);
      setCustModal(null);
      setNotice({ type: 'success', text: 'Customer profile created.' });
      loadCustomers();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const openHistory = async (customer) => {
    try {
      const res = await api.get(`/customers/${customer._id}/history`);
      setHistoryModal(res);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleSaveFeedback = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/customers/${feedbackModal.customer._id}/feedback`, {
        rating: Number(feedbackModal.rating),
        comment: feedbackModal.comment,
      });
      setFeedbackModal(null);
      setNotice({ type: 'success', text: 'Customer feedback recorded.' });
      loadCustomers();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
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
        icon={Users}
        title="Customer & Loyalty Management"
        description="Track customer profiles, order histories, total spending, loyalty points, and feedback."
        theme={theme}
        actions={
          hasPermission('customers:manage') && (
            <button
              type="button"
              onClick={() => setCustModal({ name: '', phone: '', email: '', address: '' })}
              className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: theme.primary }}
            >
              <Plus className="h-4 w-4" /> Add Customer
            </button>
          )
        }
      />

      <AlertBanner
        type={notice.type}
        message={notice.text}
        onDismiss={() => setNotice({ type: 'info', text: '' })}
      />

      <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
        <div className="mb-4">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer name, phone, code..."
            className="page-search w-64 rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200">
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Contact & Address</th>
                <th className="py-2.5 px-3">Orders</th>
                <th className="py-2.5 px-3">Total Spending</th>
                <th className="py-2.5 px-3">Loyalty Points</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {customers.map((c) => (
                <tr key={c._id}>
                  <td className="py-3 px-3">
                    <div className="font-semibold">{c.name}</div>
                    <div className="text-[11px] opacity-65">{c.customerCode}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div>{c.phone}</div>
                    <div className="text-[11px] opacity-65">{c.address || '—'}</div>
                  </td>
                  <td className="py-3 px-3">{c.orderCount || 0}</td>
                  <td className="py-3 px-3 font-bold">{formatBDT(c.totalSpending)}</td>
                  <td className="py-3 px-3">
                    <StatusBadge label={`${c.loyaltyPoints || 0} pts`} tone="purple" isDark={isDark} />
                  </td>
                  <td className="py-3 px-3 text-right space-x-1">
                    <button
                      type="button"
                      onClick={() => openHistory(c)}
                      className="inline-flex items-center gap-1 rounded border border-stone-300 px-2.5 py-1 text-[11px] cursor-pointer"
                    >
                      <History className="h-3.5 w-3.5" /> History
                    </button>
                    {hasPermission('customers:manage') && (
                      <button
                        type="button"
                        onClick={() => setFeedbackModal({ customer: c, rating: 5, comment: '' })}
                        className="inline-flex items-center gap-1 rounded border border-stone-300 px-2.5 py-1 text-[11px] cursor-pointer"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" /> Feedback
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {custModal && (
        <Modal title="Add Customer Profile" theme={theme} onClose={() => setCustModal(null)} maxWidth="max-w-md">
          <form onSubmit={handleSaveCustomer} className="space-y-3 text-xs">
            <input type="text" required placeholder="Full Name *" value={custModal.name} onChange={(e) => setCustModal({ ...custModal, name: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <input type="tel" required placeholder="Phone (01XXXXXXXXX) *" value={custModal.phone} onChange={(e) => setCustModal({ ...custModal, phone: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <input type="email" placeholder="Email" value={custModal.email} onChange={(e) => setCustModal({ ...custModal, email: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <input type="text" placeholder="Address" value={custModal.address} onChange={(e) => setCustModal({ ...custModal, address: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCustModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Save Customer</button>
            </div>
          </form>
        </Modal>
      )}

      {historyModal && (
        <Modal title={`Customer Profile — ${historyModal.customer.name}`} theme={theme} onClose={() => setHistoryModal(null)} maxWidth="max-w-2xl">
          <div className="space-y-4 text-xs">
            <div>
              <h4 className="font-bold mb-2">Order History ({historyModal.orders.length})</h4>
              <table className="w-full text-left">
                <thead><tr className="border-b"><th className="py-1.5">Order #</th><th>Date</th><th>Total</th><th>Status</th></tr></thead>
                <tbody>
                  {historyModal.orders.map((o) => (
                    <tr key={o._id} className="border-b border-stone-100">
                      <td className="py-1.5 font-semibold">{o.orderNumber}</td>
                      <td>{formatDhakaDateTime(o.createdAt)}</td>
                      <td>{formatBDT(o.totalAmount)}</td>
                      <td>{o.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {(historyModal.customer.feedback || []).length > 0 && (
              <div>
                <h4 className="font-bold mb-2">Feedback</h4>
                <ul className="space-y-1">
                  {historyModal.customer.feedback.map((f, i) => (
                    <li key={i} className="rounded border border-stone-200 px-3 py-2">
                      <strong>{f.rating}/5 ★</strong> — {f.comment}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Modal>
      )}

      {feedbackModal && (
        <Modal title={`Record Feedback — ${feedbackModal.customer.name}`} theme={theme} onClose={() => setFeedbackModal(null)} maxWidth="max-w-md">
          <form onSubmit={handleSaveFeedback} className="space-y-3 text-xs">
            <select value={feedbackModal.rating} onChange={(e) => setFeedbackModal({ ...feedbackModal, rating: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
              {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} Star(s)</option>)}
            </select>
            <textarea rows={3} required placeholder="Customer comments..." value={feedbackModal.comment} onChange={(e) => setFeedbackModal({ ...feedbackModal, comment: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFeedbackModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Submit Feedback</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
