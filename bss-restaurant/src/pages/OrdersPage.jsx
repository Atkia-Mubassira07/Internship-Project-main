import { useState, useEffect, useCallback } from 'react';
import {
  Receipt,
  Printer,
  CreditCard,
  ArrowLeftRight,
  RotateCcw,
  XCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatBDT, formatDhakaDateTime } from '../utils/formatters';
import { printOrderReceipt } from '../components/receipts/PrintDocuments';
import {
  PageBanner,
  Modal,
  StatusBadge,
  AlertBanner,
} from '../components/common/UiPrimitives';

const STATUS_OPTIONS = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Prepared to Serve',
  'Served',
  'Paid',
];

function getStatusTone(status) {
  if (['Paid', 'Completed', 'Served'].includes(status)) return 'green';
  if (['Cancelled', 'Refunded'].includes(status)) return 'red';
  if (['Confirmed'].includes(status)) return 'blue';
  return 'amber';
}

export default function OrdersPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { settings, hasPermission } = useAuth();

  const [tab, setTab] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [transactions, setTransactions] = useState([]);
  const [tables, setTables] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);

  const [paymentModal, setPaymentModal] = useState(null);
  const [transferModal, setTransferModal] = useState(null);
  const [refundModal, setRefundModal] = useState(null);
  const [cancelModal, setCancelModal] = useState(null);
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const loadData = useCallback(async () => {
    try {
      const [ordRes, tblRes] = await Promise.all([
        api.get(
          `/orders?page=${page}&limit=15&status=${encodeURIComponent(statusFilter)}&search=${encodeURIComponent(search)}`
        ),
        api.get('/tables').catch(() => ({ tables: [] })),
      ]);
      setOrders(ordRes.items || []);
      setPagination(ordRes.pagination || { page: 1, totalPages: 1, total: 0 });
      setTables(tblRes.tables || []);

      if (tab === 'transactions') {
        const txRes = await api.get('/orders/transactions?limit=50');
        setTransactions(txRes.items || []);
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, [page, statusFilter, search, tab]);

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleStatusChange = async (orderId, nextStatus) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status: nextStatus });
      setNotice({ type: 'success', text: `Order status updated to ${nextStatus}.` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/orders/${paymentModal.order._id}/payments`, {
        payments: [
          {
            paymentMethod: paymentModal.paymentMethod,
            amount: Number(paymentModal.amount),
            reference: paymentModal.reference,
            idempotencyKey: `ord-pay-${paymentModal.order._id}-${Date.now()}`,
          },
        ],
        allowNegativeStock: paymentModal.allowNegativeStock,
      });
      setPaymentModal(null);
      setNotice({ type: 'success', text: 'Payment recorded successfully.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleTransferTable = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/orders/${transferModal.order._id}/transfer`, {
        targetTableId: transferModal.targetTableId,
      });
      setTransferModal(null);
      setNotice({ type: 'success', text: 'Order transferred to selected table.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleRefund = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/orders/${refundModal.order._id}/refund`, {
        amount: Number(refundModal.amount),
        paymentMethod: refundModal.paymentMethod,
        reason: refundModal.reason,
        restoreStock: refundModal.restoreStock,
      });
      setRefundModal(null);
      setNotice({ type: 'success', text: 'Refund processed and logged.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleCancelOrder = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/orders/${cancelModal.order._id}/cancel`, {
        reason: cancelModal.reason,
        restoreStock: cancelModal.restoreStock,
      });
      setCancelModal(null);
      setNotice({ type: 'success', text: 'Order cancelled.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const cardClass = isDark
    ? 'border-[#333C56] bg-[#293046] text-white'
    : 'border-stone-200 bg-white text-stone-900';

  const paymentMethods = (settings?.paymentMethods || []).filter((m) => m.enabled);

  return (
    <div
      className={`theme-accent-controls animate-slide-fade mx-auto max-w-[1440px] space-y-5 ${
        isDark ? 'theme-dark' : ''
      }`}
      style={{ '--theme-accent': theme.primary }}
    >
      <PageBanner
        icon={Receipt}
        title="Orders & Transactions"
        description="Manage dine-in, takeaway, and delivery bills, split payments, table transfers, and refunds."
        theme={theme}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('orders')}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'orders' ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
              }`}
              style={tab === 'orders' ? { backgroundColor: theme.primary } : undefined}
            >
              Orders ({pagination.total})
            </button>
            <button
              type="button"
              onClick={() => setTab('transactions')}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'transactions' ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
              }`}
              style={tab === 'transactions' ? { backgroundColor: theme.primary } : undefined}
            >
              Transaction Ledger
            </button>
          </div>
        }
      />

      <AlertBanner
        type={notice.type}
        message={notice.text}
        onDismiss={() => setNotice({ type: 'info', text: '' })}
      />

      {tab === 'orders' ? (
        <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search order #, customer, table..."
                className="page-search w-60 rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
              />
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
              >
                <option value="All">All Statuses</option>
                {[...STATUS_OPTIONS, 'Cancelled', 'Refunded'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-3 px-3">Order #</th>
                  <th className="py-3 px-3">Type / Table</th>
                  <th className="py-3 px-3">Customer</th>
                  <th className="py-3 px-3">Items</th>
                  <th className="py-3 px-3">Total / Paid / Due</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center opacity-60">
                      No orders found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => {
                    const isClosed = ['Cancelled', 'Refunded'].includes(o.status);
                    const refundable = (o.paidAmount || 0) - (o.refundedAmount || 0);
                    return (
                      <tr key={o._id}>
                        <td className="py-3 px-3">
                          <div className="font-bold">{o.orderNumber}</div>
                          <div className="text-[11px] opacity-65">{formatDhakaDateTime(o.createdAt)}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium">{o.orderType}</div>
                          <div className="text-[11px] opacity-70">{o.tableName || '—'}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div>{o.customerName}</div>
                          {o.customerPhone && <div className="text-[11px] opacity-70">{o.customerPhone}</div>}
                        </td>
                        <td className="py-3 px-3 max-w-[220px]">
                          <p className="truncate">
                            {(o.items || []).map((i) => `${i.name} ×${i.qty}`).join(', ')}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold">{formatBDT(o.totalAmount)}</div>
                          <div className="text-[11px] text-emerald-600">
                            Paid: {formatBDT(o.paidAmount)}
                            {o.dueAmount > 0 && (
                              <span className="text-amber-600 ml-1">• Due: {formatBDT(o.dueAmount)}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {!isClosed && hasPermission('orders:update') ? (
                            <select
                              value={o.status}
                              onChange={(e) => handleStatusChange(o._id, e.target.value)}
                              className="rounded border border-stone-300 bg-transparent px-2 py-1 text-[11px] font-semibold"
                            >
                              {STATUS_OPTIONS.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <StatusBadge label={o.status} tone={getStatusTone(o.status)} isDark={isDark} />
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              title="Print Receipt"
                              onClick={() => printOrderReceipt(o, settings)}
                              className="rounded p-1.5 hover:bg-stone-100 cursor-pointer"
                            >
                              <Printer className="h-4 w-4" />
                            </button>

                            {!isClosed && o.dueAmount > 0 && hasPermission('orders:payment') && (
                              <button
                                type="button"
                                title="Record Payment"
                                onClick={() =>
                                  setPaymentModal({
                                    order: o,
                                    paymentMethod: paymentMethods[0]?.key || 'cash',
                                    amount: o.dueAmount,
                                    reference: '',
                                    allowNegativeStock: false,
                                  })
                                }
                                className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                              >
                                <CreditCard className="h-4 w-4" />
                              </button>
                            )}

                            {!isClosed && o.orderType === 'Dine-In' && !['Paid', 'Completed'].includes(o.status) && hasPermission('orders:update', 'tables:manage') && (
                              <button
                                type="button"
                                title="Transfer Table"
                                onClick={() =>
                                  setTransferModal({
                                    order: o,
                                    targetTableId: tables.find((t) => t.status === 'Available')?._id || '',
                                  })
                                }
                                className="rounded p-1.5 text-sky-600 hover:bg-sky-50 cursor-pointer"
                              >
                                <ArrowLeftRight className="h-4 w-4" />
                              </button>
                            )}

                            {refundable > 0 && hasPermission('orders:refund') && (
                              <button
                                type="button"
                                title="Refund Payment"
                                onClick={() =>
                                  setRefundModal({
                                    order: o,
                                    amount: refundable,
                                    paymentMethod: 'cash',
                                    reason: '',
                                    restoreStock: false,
                                  })
                                }
                                className="rounded p-1.5 text-amber-600 hover:bg-amber-50 cursor-pointer"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                            )}

                            {!isClosed && o.paidAmount <= o.refundedAmount && hasPermission('orders:cancel') && (
                              <button
                                type="button"
                                title="Cancel Order"
                                onClick={() =>
                                  setCancelModal({ order: o, reason: '', restoreStock: true })
                                }
                                className="rounded p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                <XCircle className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} orders)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded border border-stone-300 p-1.5 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-stone-300 p-1.5 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
          <h2 className="mb-4 text-base font-bold">Payment & Refund Transaction Ledger</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2.5 px-3">Txn #</th>
                  <th className="py-2.5 px-3">Date & Time</th>
                  <th className="py-2.5 px-3">Order</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Method</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Staff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {transactions.map((tx) => (
                  <tr key={tx._id}>
                    <td className="py-2.5 px-3 font-semibold">{tx.transactionNumber}</td>
                    <td className="py-2.5 px-3">{formatDhakaDateTime(tx.createdAt)}</td>
                    <td className="py-2.5 px-3">{tx.orderId?.orderNumber || '—'}</td>
                    <td className="py-2.5 px-3">
                      <StatusBadge
                        label={tx.type === 'refund' ? 'Refund' : 'Payment'}
                        tone={tx.type === 'refund' ? 'red' : 'green'}
                        isDark={isDark}
                      />
                    </td>
                    <td className="py-2.5 px-3 uppercase">{tx.paymentMethod}</td>
                    <td className="py-2.5 px-3 font-bold">
                      {tx.type === 'refund' ? `-${formatBDT(tx.amount)}` : formatBDT(tx.amount)}
                    </td>
                    <td className="py-2.5 px-3">{tx.processedBy?.name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {paymentModal && (
        <Modal
          title={`Record Payment — ${paymentModal.order.orderNumber}`}
          theme={theme}
          onClose={() => setPaymentModal(null)}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleRecordPayment} className="space-y-4 text-xs">
            <p>
              Remaining Due: <strong>{formatBDT(paymentModal.order.dueAmount)}</strong>
            </p>
            <div>
              <label className="block font-semibold mb-1">Payment Method</label>
              <select
                value={paymentModal.paymentMethod}
                onChange={(e) => setPaymentModal({ ...paymentModal, paymentMethod: e.target.value })}
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              >
                {paymentMethods.map((m) => (
                  <option key={m.key} value={m.key}>{m.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Amount (BDT)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={paymentModal.order.dueAmount}
                required
                value={paymentModal.amount}
                onChange={(e) => setPaymentModal({ ...paymentModal, amount: e.target.value })}
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Reference / TrxID</label>
              <input
                type="text"
                value={paymentModal.reference}
                onChange={(e) => setPaymentModal({ ...paymentModal, reference: e.target.value })}
                placeholder="Optional bKash/Card TrxID"
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPaymentModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>
                Confirm Payment
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Table Transfer Modal */}
      {transferModal && (
        <Modal
          title={`Transfer Table — ${transferModal.order.orderNumber}`}
          theme={theme}
          onClose={() => setTransferModal(null)}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleTransferTable} className="space-y-4 text-xs">
            <p>Current Table: <strong>{transferModal.order.tableName}</strong></p>
            <select
              required
              value={transferModal.targetTableId}
              onChange={(e) => setTransferModal({ ...transferModal, targetTableId: e.target.value })}
              className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
            >
              <option value="">Select target table</option>
              {tables
                .filter((t) => t.status === 'Available' || t.status === 'Reserved')
                .map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name} ({t.seats} seats — {t.status})
                  </option>
                ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTransferModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>
                Transfer Order
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Refund Modal */}
      {refundModal && (
        <Modal
          title={`Process Refund — ${refundModal.order.orderNumber}`}
          theme={theme}
          onClose={() => setRefundModal(null)}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleRefund} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Refund Amount (Max {formatBDT(refundModal.order.paidAmount - refundModal.order.refundedAmount)})</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={refundModal.amount}
                onChange={(e) => setRefundModal({ ...refundModal, amount: e.target.value })}
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Reason *</label>
              <input
                type="text"
                required
                value={refundModal.reason}
                onChange={(e) => setRefundModal({ ...refundModal, reason: e.target.value })}
                placeholder="Reason for refund"
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={refundModal.restoreStock}
                onChange={(e) => setRefundModal({ ...refundModal, restoreStock: e.target.checked })}
              />
              <span>Restore deducted inventory stock</span>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefundModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded bg-red-600 px-4 py-2 font-semibold text-white cursor-pointer">
                Authorize Refund
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Cancel Order Modal */}
      {cancelModal && (
        <Modal
          title={`Cancel Order — ${cancelModal.order.orderNumber}`}
          theme={theme}
          onClose={() => setCancelModal(null)}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleCancelOrder} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Cancellation Reason *</label>
              <input
                type="text"
                required
                value={cancelModal.reason}
                onChange={(e) => setCancelModal({ ...cancelModal, reason: e.target.value })}
                placeholder="Customer changed mind, kitchen issue, etc."
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCancelModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">
                Keep Order
              </button>
              <button type="submit" className="rounded bg-red-600 px-4 py-2 font-semibold text-white cursor-pointer">
                Confirm Cancellation
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
