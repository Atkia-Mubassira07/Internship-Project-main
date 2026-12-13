import { useState, useEffect, useCallback } from 'react';
import {
  ShoppingCart,
  Plus,
  CheckCircle,
  PackageCheck,
  Printer,
  CreditCard,
  RotateCcw,
} from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatBDT, formatDhakaDate } from '../utils/formatters';
import { printPurchaseInvoice } from '../components/receipts/PrintDocuments';
import { PageBanner, Modal, StatusBadge, AlertBanner } from '../components/common/UiPrimitives';

export default function PurchasesPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { settings, hasPermission } = useAuth();

  const [tab, setTab] = useState('po');
  const [purchases, setPurchases] = useState([]);
  const [requisitions, setRequisitions] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [ingredients, setIngredients] = useState([]);

  const [poModal, setPoModal] = useState(null);
  const [reqModal, setReqModal] = useState(null);
  const [payPoModal, setPayPoModal] = useState(null);
  const [returnModal, setReturnModal] = useState(null);
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const loadData = useCallback(async () => {
    try {
      const [poRes, reqRes, supRes, ingRes] = await Promise.all([
        api.get('/purchases?limit=50'),
        api.get('/requisitions'),
        api.get('/suppliers'),
        api.get('/inventory/ingredients'),
      ]);
      setPurchases(poRes.items || []);
      setRequisitions(reqRes.requisitions || []);
      setSuppliers(supRes.suppliers || []);
      setIngredients(ingRes.items || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleCreatePo = async (e) => {
    e.preventDefault();
    try {
      await api.post('/purchases', {
        ...poModal,
        items: poModal.items.map((i) => ({
          ingredientId: i.ingredientId,
          quantity: Number(i.quantity),
          unitPrice: Number(i.unitPrice),
        })),
      });
      setPoModal(null);
      setNotice({ type: 'success', text: 'Purchase Order created.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleCreateReq = async (e) => {
    e.preventDefault();
    try {
      await api.post('/requisitions', {
        ...reqModal,
        items: reqModal.items.map((i) => ({
          ingredientId: i.ingredientId,
          quantity: Number(i.quantity),
        })),
      });
      setReqModal(null);
      setNotice({ type: 'success', text: 'Purchase requisition submitted.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleApprovePo = async (id) => {
    try {
      await api.post(`/purchases/${id}/approve`);
      setNotice({ type: 'success', text: 'Purchase Order approved.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleReceivePo = async (po) => {
    try {
      await api.post(`/purchases/${po._id}/receive`, {
        idempotencyKey: `rcv-${po._id}-${Date.now()}`,
      });
      setNotice({
        type: 'success',
        text: `Stock received for ${po.poNumber}! Inventory & supplier balance updated.`,
      });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handlePayPo = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/suppliers/${payPoModal.po.supplierId._id}/payments`, {
        purchaseOrderId: payPoModal.po._id,
        amount: Number(payPoModal.amount),
        paymentMethod: payPoModal.paymentMethod,
        reference: payPoModal.reference,
      });
      setPayPoModal(null);
      setNotice({ type: 'success', text: 'Purchase bill payment recorded.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleReturnPo = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/purchases/${returnModal.po._id}/return`, {
        items: returnModal.items.filter((i) => Number(i.quantity) > 0),
        reason: returnModal.reason,
      });
      setReturnModal(null);
      setNotice({ type: 'success', text: 'Purchase return recorded and stock reduced.' });
      loadData();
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
        icon={ShoppingCart}
        title="Purchase Management"
        description="Manage purchase requisitions, supplier POs, approvals, stock receiving, invoices, returns, and bill payments."
        theme={theme}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('po')}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'po' ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
              }`}
              style={tab === 'po' ? { backgroundColor: theme.primary } : undefined}
            >
              Purchase Orders ({purchases.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('req')}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'req' ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
              }`}
              style={tab === 'req' ? { backgroundColor: theme.primary } : undefined}
            >
              Requisitions ({requisitions.length})
            </button>
            {hasPermission('purchases:create') && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setReqModal({
                      department: 'Kitchen',
                      notes: '',
                      items: [{ ingredientId: ingredients[0]?._id || '', quantity: 5 }],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Requisition
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPoModal({
                      supplierId: suppliers[0]?._id || '',
                      notes: '',
                      items: [
                        {
                          ingredientId: ingredients[0]?._id || '',
                          quantity: 10,
                          unitPrice: ingredients[0]?.purchasePrice || 0,
                        },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-md px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: theme.primary }}
                >
                  <Plus className="h-4 w-4" /> Create PO
                </button>
              </>
            )}
          </div>
        }
      />

      <AlertBanner
        type={notice.type}
        message={notice.text}
        onDismiss={() => setNotice({ type: 'info', text: '' })}
      />

      {tab === 'po' ? (
        <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2.5 px-3">PO / Invoice</th>
                  <th className="py-2.5 px-3">Supplier</th>
                  <th className="py-2.5 px-3">Items</th>
                  <th className="py-2.5 px-3">Total / Paid / Due</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {purchases.map((po) => (
                  <tr key={po._id}>
                    <td className="py-3 px-3">
                      <div className="font-bold">{po.poNumber}</div>
                      <div className="text-[11px] opacity-65">
                        {po.invoiceNumber || 'No invoice yet'} • {formatDhakaDate(po.createdAt)}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-medium">{po.supplierId?.name || '—'}</td>
                    <td className="py-3 px-3">
                      {(po.items || []).map((i) => `${i.ingredientName} (${i.quantity} ${i.unit})`).join(', ')}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold">{formatBDT(po.totalAmount)}</div>
                      <div className="text-[11px] opacity-75">
                        Paid: {formatBDT(po.paidAmount)} • Due: {formatBDT(po.dueAmount)}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        label={po.status}
                        tone={po.status === 'Received' ? 'green' : po.status === 'Approved' ? 'blue' : 'amber'}
                        isDark={isDark}
                      />
                    </td>
                    <td className="py-3 px-3 text-right space-x-1">
                      <button
                        type="button"
                        title="Print Purchase Invoice"
                        onClick={() => printPurchaseInvoice(po, settings)}
                        className="rounded p-1.5 hover:bg-stone-100 cursor-pointer"
                      >
                        <Printer className="h-4 w-4" />
                      </button>

                      {po.status === 'Pending Approval' && hasPermission('purchases:approve') && (
                        <button
                          type="button"
                          onClick={() => handleApprovePo(po._id)}
                          className="inline-flex items-center gap-1 rounded bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <CheckCircle className="h-3.5 w-3.5" /> Approve
                        </button>
                      )}

                      {['Approved', 'Partially Received'].includes(po.status) && hasPermission('purchases:receive') && (
                        <button
                          type="button"
                          onClick={() => handleReceivePo(po)}
                          className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <PackageCheck className="h-3.5 w-3.5" /> Receive Stock
                        </button>
                      )}

                      {['Received', 'Partially Received'].includes(po.status) && po.dueAmount > 0 && hasPermission('suppliers:pay') && (
                        <button
                          type="button"
                          onClick={() =>
                            setPayPoModal({
                              po,
                              amount: po.dueAmount,
                              paymentMethod: 'bank',
                              reference: '',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                          style={{ backgroundColor: theme.primary }}
                        >
                          <CreditCard className="h-3.5 w-3.5" /> Pay Bill
                        </button>
                      )}

                      {['Received', 'Partially Received'].includes(po.status) && hasPermission('purchases:receive') && (
                        <button
                          type="button"
                          title="Purchase Return"
                          onClick={() =>
                            setReturnModal({
                              po,
                              reason: '',
                              items: po.items.map((i) => ({
                                ingredientId: i.ingredientId,
                                ingredientName: i.ingredientName,
                                max: i.receivedQuantity - i.returnedQuantity,
                                quantity: 0,
                              })),
                            })
                          }
                          className="rounded p-1.5 text-amber-600 hover:bg-amber-50 cursor-pointer"
                        >
                          <RotateCcw className="h-4 w-4" />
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
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200">
                <th className="py-2.5 px-3">Req #</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Items</th>
                <th className="py-2.5 px-3">Requested By</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {requisitions.map((r) => (
                <tr key={r._id}>
                  <td className="py-2.5 px-3 font-bold">{r.requisitionNumber}</td>
                  <td className="py-2.5 px-3">{r.department}</td>
                  <td className="py-2.5 px-3">
                    {r.items.map((i) => `${i.ingredientName} ×${i.quantity} ${i.unit}`).join(', ')}
                  </td>
                  <td className="py-2.5 px-3">{r.requestedBy?.name || '—'}</td>
                  <td className="py-2.5 px-3">
                    <StatusBadge label={r.status} tone={r.status === 'Converted' || r.status === 'Approved' ? 'green' : 'amber'} isDark={isDark} />
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {r.status === 'Pending' && hasPermission('purchases:create') && (
                      <button
                        type="button"
                        onClick={() =>
                          setPoModal({
                            supplierId: suppliers[0]?._id || '',
                            requisitionId: r._id,
                            notes: `From ${r.requisitionNumber}`,
                            items: r.items.map((i) => ({
                              ingredientId: i.ingredientId,
                              quantity: i.quantity,
                              unitPrice: i.unitPrice,
                            })),
                          })
                        }
                        className="rounded px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                        style={{ backgroundColor: theme.primary }}
                      >
                        Convert to PO
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create PO Modal */}
      {poModal && (
        <Modal title="Create Purchase Order" theme={theme} onClose={() => setPoModal(null)} maxWidth="max-w-2xl">
          <form onSubmit={handleCreatePo} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Supplier *</label>
              <select
                required
                value={poModal.supplierId}
                onChange={(e) => setPoModal({ ...poModal, supplierId: e.target.value })}
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              >
                {suppliers.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="font-bold">Purchase Items</span>
                <button
                  type="button"
                  onClick={() =>
                    setPoModal({
                      ...poModal,
                      items: [
                        ...poModal.items,
                        { ingredientId: ingredients[0]?._id || '', quantity: 1, unitPrice: ingredients[0]?.purchasePrice || 0 },
                      ],
                    })
                  }
                  className="font-semibold cursor-pointer"
                  style={{ color: theme.primary }}
                >
                  + Add Line
                </button>
              </div>
              {poModal.items.map((line, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 mb-2">
                  <select
                    value={line.ingredientId}
                    onChange={(e) => {
                      const ing = ingredients.find((x) => x._id === e.target.value);
                      const next = [...poModal.items];
                      next[idx].ingredientId = e.target.value;
                      if (ing) next[idx].unitPrice = ing.purchasePrice;
                      setPoModal({ ...poModal, items: next });
                    }}
                    className="col-span-6 rounded border border-stone-300 px-2 py-1.5"
                  >
                    {ingredients.map((i) => (
                      <option key={i._id} value={i._id}>{i.name} ({i.unit})</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={line.quantity}
                    onChange={(e) => {
                      const next = [...poModal.items];
                      next[idx].quantity = e.target.value;
                      setPoModal({ ...poModal, items: next });
                    }}
                    placeholder="Qty"
                    className="col-span-3 rounded border border-stone-300 px-2 py-1.5"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={line.unitPrice}
                    onChange={(e) => {
                      const next = [...poModal.items];
                      next[idx].unitPrice = e.target.value;
                      setPoModal({ ...poModal, items: next });
                    }}
                    placeholder="Unit Price"
                    className="col-span-3 rounded border border-stone-300 px-2 py-1.5"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPoModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Create Purchase Order</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Requisition Modal */}
      {reqModal && (
        <Modal title="New Purchase Requisition" theme={theme} onClose={() => setReqModal(null)}>
          <form onSubmit={handleCreateReq} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Department</label>
              <input type="text" value={reqModal.department} onChange={(e) => setReqModal({ ...reqModal, department: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            </div>
            {reqModal.items.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <select
                  value={line.ingredientId}
                  onChange={(e) => {
                    const next = [...reqModal.items];
                    next[idx].ingredientId = e.target.value;
                    setReqModal({ ...reqModal, items: next });
                  }}
                  className="col-span-8 rounded border border-stone-300 px-2 py-1.5"
                >
                  {ingredients.map((i) => <option key={i._id} value={i._id}>{i.name} ({i.unit})</option>)}
                </select>
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={line.quantity}
                  onChange={(e) => {
                    const next = [...reqModal.items];
                    next[idx].quantity = e.target.value;
                    setReqModal({ ...reqModal, items: next });
                  }}
                  className="col-span-4 rounded border border-stone-300 px-2 py-1.5"
                />
              </div>
            ))}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReqModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Submit Requisition</button>
            </div>
          </form>
        </Modal>
      )}

      {payPoModal && (
        <Modal title={`Pay Invoice — ${payPoModal.po.poNumber}`} theme={theme} onClose={() => setPayPoModal(null)} maxWidth="max-w-md">
          <form onSubmit={handlePayPo} className="space-y-3 text-xs">
            <p>Due Balance: <strong>{formatBDT(payPoModal.po.dueAmount)}</strong></p>
            <input type="number" step="0.01" min="0.01" max={payPoModal.po.dueAmount} required value={payPoModal.amount} onChange={(e) => setPayPoModal({ ...payPoModal, amount: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <select value={payPoModal.paymentMethod} onChange={(e) => setPayPoModal({ ...payPoModal, paymentMethod: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
              <option value="bank">Bank Transfer</option>
              <option value="cash">Cash</option>
              <option value="bkash">bKash</option>
              <option value="nagad">Nagad</option>
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayPoModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Pay Supplier</button>
            </div>
          </form>
        </Modal>
      )}

      {returnModal && (
        <Modal title={`Purchase Return — ${returnModal.po.poNumber}`} theme={theme} onClose={() => setReturnModal(null)} maxWidth="max-w-lg">
          <form onSubmit={handleReturnPo} className="space-y-3 text-xs">
            {returnModal.items.map((item, idx) => (
              <div key={item.ingredientId} className="flex items-center justify-between gap-3">
                <span>{item.ingredientName} (max {item.max})</span>
                <input
                  type="number"
                  min="0"
                  max={item.max}
                  step="0.01"
                  value={item.quantity}
                  onChange={(e) => {
                    const next = [...returnModal.items];
                    next[idx].quantity = Number(e.target.value);
                    setReturnModal({ ...returnModal, items: next });
                  }}
                  className="w-28 rounded border border-stone-300 px-2 py-1.5"
                />
              </div>
            ))}
            <input
              type="text"
              required
              placeholder="Reason for return..."
              value={returnModal.reason}
              onChange={(e) => setReturnModal({ ...returnModal, reason: e.target.value })}
              className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReturnModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded bg-amber-600 px-4 py-2 font-semibold text-white cursor-pointer">Submit Return</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
