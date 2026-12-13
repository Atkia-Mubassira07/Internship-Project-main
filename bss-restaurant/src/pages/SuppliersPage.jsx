import { useState, useEffect, useCallback } from 'react';
import { Truck, Plus, CreditCard, FileText } from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatBDT, formatDhakaDate } from '../utils/formatters';
import { PageBanner, Modal, StatusBadge, AlertBanner } from '../components/common/UiPrimitives';

const EMPTY_SUP = {
  name: '',
  contactPerson: '',
  phone: '',
  email: '',
  address: '',
  rating: 5,
  notes: '',
};

export default function SuppliersPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { hasPermission } = useAuth();

  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [supModal, setSupModal] = useState(null);
  const [payModal, setPayModal] = useState(null);
  const [ledgerModal, setLedgerModal] = useState(null);
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const loadSuppliers = useCallback(async () => {
    try {
      const res = await api.get(`/suppliers?search=${encodeURIComponent(search)}`);
      setSuppliers(res.suppliers || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadSuppliers, 0);
    return () => clearTimeout(t);
  }, [loadSuppliers]);

  const handleSaveSupplier = async (e) => {
    e.preventDefault();
    try {
      if (supModal._id) {
        await api.put(`/suppliers/${supModal._id}`, supModal);
        setNotice({ type: 'success', text: 'Supplier updated.' });
      } else {
        await api.post('/suppliers', supModal);
        setNotice({ type: 'success', text: 'Supplier created.' });
      }
      setSupModal(null);
      loadSuppliers();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/suppliers/${payModal.supplier._id}/payments`, {
        amount: Number(payModal.amount),
        paymentMethod: payModal.paymentMethod,
        reference: payModal.reference,
        notes: payModal.notes,
      });
      setPayModal(null);
      setNotice({ type: 'success', text: 'Supplier payment recorded and balance updated.' });
      loadSuppliers();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const openLedger = async (supplier) => {
    try {
      const res = await api.get(`/suppliers/${supplier._id}/ledger`);
      setLedgerModal(res);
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
        icon={Truck}
        title="Supplier Management"
        description="Manage vendor contacts, supplied items, purchase history, outstanding balances, and payments."
        theme={theme}
        actions={
          hasPermission('suppliers:manage') && (
            <button
              type="button"
              onClick={() => setSupModal({ ...EMPTY_SUP })}
              className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: theme.primary }}
            >
              <Plus className="h-4 w-4" /> Add Supplier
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
            placeholder="Search supplier name, contact, phone..."
            className="page-search w-64 rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200">
                <th className="py-2.5 px-3">Supplier</th>
                <th className="py-2.5 px-3">Contact & Address</th>
                <th className="py-2.5 px-3">Purchased</th>
                <th className="py-2.5 px-3">Paid</th>
                <th className="py-2.5 px-3">Balance Due</th>
                <th className="py-2.5 px-3">Performance</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {suppliers.map((s) => (
                <tr key={s._id}>
                  <td className="py-3 px-3">
                    <div className="font-semibold">{s.name}</div>
                    <div className="text-[11px] opacity-65">{s.supplierCode}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div>{s.contactPerson || '—'} ({s.phone})</div>
                    <div className="text-[11px] opacity-65">{s.address || '—'}</div>
                  </td>
                  <td className="py-3 px-3">{formatBDT(s.totalPurchased)}</td>
                  <td className="py-3 px-3 text-emerald-600">{formatBDT(s.totalPaid)}</td>
                  <td className="py-3 px-3">
                    <StatusBadge
                      label={formatBDT(s.outstandingBalance)}
                      tone={s.outstandingBalance > 0 ? 'amber' : 'green'}
                      isDark={isDark}
                    />
                  </td>
                  <td className="py-3 px-3">
                    <div>Rating: {s.rating || 5}/5</div>
                    <div className="text-[11px] opacity-65">
                      {s.totalDeliveries > 0
                        ? `${Math.round((s.onTimeDeliveries / s.totalDeliveries) * 100)}% on-time`
                        : 'New vendor'}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right space-x-1">
                    <button
                      type="button"
                      onClick={() => openLedger(s)}
                      className="inline-flex items-center gap-1 rounded border border-stone-300 px-2 py-1 text-[11px] cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" /> Ledger
                    </button>
                    {s.outstandingBalance > 0 && hasPermission('suppliers:pay') && (
                      <button
                        type="button"
                        onClick={() =>
                          setPayModal({
                            supplier: s,
                            amount: s.outstandingBalance,
                            paymentMethod: 'bank',
                            reference: '',
                            notes: '',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                        style={{ backgroundColor: theme.primary }}
                      >
                        <CreditCard className="h-3.5 w-3.5" /> Pay
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {supModal && (
        <Modal title={supModal._id ? 'Edit Supplier' : 'Add Supplier'} theme={theme} onClose={() => setSupModal(null)}>
          <form onSubmit={handleSaveSupplier} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-semibold mb-1">Supplier Name *</label>
                <input type="text" required value={supModal.name} onChange={(e) => setSupModal({ ...supModal, name: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Contact Person</label>
                <input type="text" value={supModal.contactPerson} onChange={(e) => setSupModal({ ...supModal, contactPerson: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Phone *</label>
                <input type="tel" required value={supModal.phone} onChange={(e) => setSupModal({ ...supModal, phone: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Email</label>
                <input type="email" value={supModal.email} onChange={(e) => setSupModal({ ...supModal, email: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Address</label>
                <input type="text" value={supModal.address} onChange={(e) => setSupModal({ ...supModal, address: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSupModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Save Supplier</button>
            </div>
          </form>
        </Modal>
      )}

      {payModal && (
        <Modal title={`Pay Supplier — ${payModal.supplier.name}`} theme={theme} onClose={() => setPayModal(null)} maxWidth="max-w-md">
          <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
            <p>Outstanding Balance: <strong>{formatBDT(payModal.supplier.outstandingBalance)}</strong></p>
            <div>
              <label className="block font-semibold mb-1">Amount (BDT) *</label>
              <input type="number" step="0.01" min="0.01" max={payModal.supplier.outstandingBalance} required value={payModal.amount} onChange={(e) => setPayModal({ ...payModal, amount: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Payment Method</label>
              <select value={payModal.paymentMethod} onChange={(e) => setPayModal({ ...payModal, paymentMethod: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
                <option value="bank">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="card">Card</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Reference</label>
              <input type="text" value={payModal.reference} onChange={(e) => setPayModal({ ...payModal, reference: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Confirm Payment</button>
            </div>
          </form>
        </Modal>
      )}

      {ledgerModal && (
        <Modal title={`Supplier Ledger — ${ledgerModal.supplier.name}`} theme={theme} onClose={() => setLedgerModal(null)} maxWidth="max-w-3xl">
          <div className="space-y-4 text-xs">
            <div>
              <h3 className="font-bold mb-2">Purchase Orders ({ledgerModal.purchaseOrders.length})</h3>
              <table className="w-full text-left">
                <thead><tr className="border-b"><th className="py-1.5">PO #</th><th>Date</th><th>Status</th><th>Total</th><th>Due</th></tr></thead>
                <tbody>
                  {ledgerModal.purchaseOrders.map((po) => (
                    <tr key={po._id} className="border-b border-stone-100">
                      <td className="py-1.5 font-semibold">{po.poNumber}</td>
                      <td>{formatDhakaDate(po.createdAt)}</td>
                      <td>{po.status}</td>
                      <td>{formatBDT(po.totalAmount)}</td>
                      <td>{formatBDT(po.dueAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <h3 className="font-bold mb-2">Payments ({ledgerModal.payments.length})</h3>
              <table className="w-full text-left">
                <thead><tr className="border-b"><th className="py-1.5">Payment #</th><th>Date</th><th>Method</th><th>Amount</th></tr></thead>
                <tbody>
                  {ledgerModal.payments.map((p) => (
                    <tr key={p._id} className="border-b border-stone-100">
                      <td className="py-1.5 font-semibold">{p.paymentNumber}</td>
                      <td>{formatDhakaDate(p.paidAt)}</td>
                      <td className="uppercase">{p.paymentMethod}</td>
                      <td className="font-bold text-emerald-600">{formatBDT(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
