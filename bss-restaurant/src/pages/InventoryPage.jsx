import { useState, useEffect, useCallback } from 'react';
import { Boxes, Plus, ArrowUpDown, AlertTriangle, Pencil } from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatBDT, formatDhakaDate, formatDhakaDateTime } from '../utils/formatters';
import {
  PageBanner,
  Modal,
  StatusBadge,
  AlertBanner,
} from '../components/common/UiPrimitives';

const UNITS = ['kg', 'gram', 'litre', 'ml', 'pieces', 'pack', 'dozen', 'bottle'];

const EMPTY_ING = {
  name: '',
  sku: '',
  category: 'Dry Goods',
  unit: 'kg',
  currentStock: 0,
  minimumStock: 5,
  purchasePrice: 0,
  expiryDate: '',
  storageLocation: 'Main Store',
  preferredSupplierId: '',
};

export default function InventoryPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { hasPermission } = useAuth();

  const [tab, setTab] = useState('stock');
  const [ingredients, setIngredients] = useState([]);
  const [summary, setSummary] = useState({ totalItems: 0, totalValuation: 0, lowStockCount: 0 });
  const [movements, setMovements] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [ingModal, setIngModal] = useState(null);
  const [adjustModal, setAdjustModal] = useState(null);
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const loadData = useCallback(async () => {
    try {
      const [ingRes, supRes] = await Promise.all([
        api.get(`/inventory/ingredients?lowStockOnly=${lowStockOnly}&search=${encodeURIComponent(search)}`),
        api.get('/suppliers').catch(() => ({ suppliers: [] })),
      ]);
      setIngredients(ingRes.items || []);
      setSummary(ingRes.summary || { totalItems: 0, totalValuation: 0, lowStockCount: 0 });
      setSuppliers(supRes.suppliers || []);

      if (tab === 'movements') {
        const movRes = await api.get('/inventory/movements?limit=50');
        setMovements(movRes.items || []);
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, [lowStockOnly, search, tab]);

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleSaveIngredient = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...ingModal,
        currentStock: Number(ingModal.currentStock) || 0,
        minimumStock: Number(ingModal.minimumStock) || 0,
        purchasePrice: Number(ingModal.purchasePrice) || 0,
        expiryDate: ingModal.expiryDate || null,
        preferredSupplierId: ingModal.preferredSupplierId || null,
      };
      if (ingModal._id) {
        await api.put(`/inventory/ingredients/${ingModal._id}`, payload);
        setNotice({ type: 'success', text: 'Ingredient updated & linked recipe costs recalculated.' });
      } else {
        await api.post('/inventory/ingredients', payload);
        setNotice({ type: 'success', text: 'Ingredient added to inventory.' });
      }
      setIngModal(null);
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleAdjustStock = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inventory/adjust', {
        ingredientId: adjustModal.ingredient._id,
        mode: adjustModal.mode,
        quantity: adjustModal.mode !== 'physical_count' ? Number(adjustModal.quantity) : undefined,
        newCount: adjustModal.mode === 'physical_count' ? Number(adjustModal.newCount) : undefined,
        reason: adjustModal.reason,
        allowNegative: Boolean(adjustModal.allowNegative),
      });
      setAdjustModal(null);
      setNotice({ type: 'success', text: 'Stock movement recorded.' });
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
        icon={Boxes}
        title="Inventory Management"
        description="Track ingredients, stock valuation, expiry dates, physical counts, wastage, and stock movements."
        theme={theme}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('stock')}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'stock' ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
              }`}
              style={tab === 'stock' ? { backgroundColor: theme.primary } : undefined}
            >
              Stock Levels ({summary.totalItems})
            </button>
            <button
              type="button"
              onClick={() => setTab('movements')}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'movements' ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
              }`}
              style={tab === 'movements' ? { backgroundColor: theme.primary } : undefined}
            >
              Stock History
            </button>
            {hasPermission('inventory:manage') && (
              <button
                type="button"
                onClick={() => setIngModal({ ...EMPTY_ING })}
                className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.primary }}
              >
                <Plus className="h-4 w-4" /> Add Ingredient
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

      {/* Valuation Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className={`rounded-xl border p-4 shadow-xs ${cardClass}`}>
          <p className="text-xs opacity-70">Total Inventory Valuation</p>
          <p className="mt-1 text-2xl font-bold" style={{ color: theme.primary }}>
            {formatBDT(summary.totalValuation)}
          </p>
        </div>
        <div className={`rounded-xl border p-4 shadow-xs ${cardClass}`}>
          <p className="text-xs opacity-70">Active Ingredients</p>
          <p className="mt-1 text-2xl font-bold">{summary.totalItems}</p>
        </div>
        <div className={`rounded-xl border p-4 shadow-xs ${cardClass}`}>
          <p className="text-xs opacity-70 flex items-center gap-1">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" /> Low Stock Alerts
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{summary.lowStockCount}</p>
        </div>
      </div>

      {tab === 'stock' ? (
        <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ingredient, category, location..."
              className="page-search w-64 rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
            />
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
              />
              <span>Show Low-Stock Only</span>
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2.5 px-3">Ingredient</th>
                  <th className="py-2.5 px-3">Category / Location</th>
                  <th className="py-2.5 px-3">Current Stock</th>
                  <th className="py-2.5 px-3">Min Level</th>
                  <th className="py-2.5 px-3">Unit Price</th>
                  <th className="py-2.5 px-3">Valuation</th>
                  <th className="py-2.5 px-3">Expiry</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {ingredients.map((ing) => (
                  <tr key={ing._id}>
                    <td className="py-3 px-3">
                      <div className="font-semibold">{ing.name}</div>
                      <div className="text-[11px] opacity-60">{ing.sku || '—'}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div>{ing.category}</div>
                      <div className="text-[11px] opacity-65">{ing.storageLocation}</div>
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        label={`${ing.currentStock} ${ing.unit}`}
                        tone={ing.currentStock <= 0 ? 'red' : ing.isLowStock ? 'amber' : 'green'}
                        isDark={isDark}
                      />
                    </td>
                    <td className="py-3 px-3">{ing.minimumStock} {ing.unit}</td>
                    <td className="py-3 px-3">{formatBDT(ing.purchasePrice)} / {ing.unit}</td>
                    <td className="py-3 px-3 font-semibold">{formatBDT(ing.stockValue)}</td>
                    <td className="py-3 px-3">{ing.expiryDate ? formatDhakaDate(ing.expiryDate) : '—'}</td>
                    <td className="py-3 px-3 text-right space-x-1">
                      {hasPermission('inventory:adjust', 'inventory:manage') && (
                        <button
                          type="button"
                          title="Adjust / Count / Wastage"
                          onClick={() =>
                            setAdjustModal({
                              ingredient: ing,
                              mode: 'stock_in',
                              quantity: 1,
                              newCount: ing.currentStock,
                              reason: '',
                              allowNegative: false,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded border border-stone-300 px-2 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          <ArrowUpDown className="h-3.5 w-3.5" /> Adjust
                        </button>
                      )}
                      {hasPermission('inventory:manage') && (
                        <button
                          type="button"
                          title="Edit"
                          onClick={() =>
                            setIngModal({
                              ...ing,
                              expiryDate: ing.expiryDate ? String(ing.expiryDate).slice(0, 10) : '',
                              preferredSupplierId: ing.preferredSupplierId?._id || ing.preferredSupplierId || '',
                            })
                          }
                          className="rounded p-1.5 hover:bg-stone-100 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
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
          <h2 className="mb-4 text-base font-bold">Stock Movement History</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2.5 px-3">Date & Time</th>
                  <th className="py-2.5 px-3">Ingredient</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Change</th>
                  <th className="py-2.5 px-3">Prev → New</th>
                  <th className="py-2.5 px-3">Cost Impact</th>
                  <th className="py-2.5 px-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {movements.map((m) => (
                  <tr key={m._id}>
                    <td className="py-2.5 px-3">{formatDhakaDateTime(m.createdAt)}</td>
                    <td className="py-2.5 px-3 font-semibold">{m.ingredientId?.name || '—'}</td>
                    <td className="py-2.5 px-3 uppercase">{m.type.replace(/_/g, ' ')}</td>
                    <td className={`py-2.5 px-3 font-bold ${m.quantityChange >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                      {m.quantityChange >= 0 ? '+' : ''}{m.quantityChange} {m.ingredientId?.unit || ''}
                    </td>
                    <td className="py-2.5 px-3">{m.previousStock} → {m.newStock}</td>
                    <td className="py-2.5 px-3">{formatBDT(m.totalCost)}</td>
                    <td className="py-2.5 px-3">{m.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {ingModal && (
        <Modal
          title={ingModal._id ? 'Edit Ingredient' : 'Add Ingredient'}
          theme={theme}
          onClose={() => setIngModal(null)}
        >
          <form onSubmit={handleSaveIngredient} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-semibold mb-1">Ingredient Name *</label>
                <input
                  type="text"
                  required
                  value={ingModal.name}
                  onChange={(e) => setIngModal({ ...ingModal, name: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">SKU</label>
                <input
                  type="text"
                  value={ingModal.sku || ''}
                  onChange={(e) => setIngModal({ ...ingModal, sku: e.target.value })}
                  placeholder="Optional SKU"
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <input
                  type="text"
                  value={ingModal.category}
                  onChange={(e) => setIngModal({ ...ingModal, category: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Unit *</label>
                <select
                  value={ingModal.unit}
                  onChange={(e) => setIngModal({ ...ingModal, unit: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                >
                  {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              {!ingModal._id && (
                <div>
                  <label className="block font-semibold mb-1">Opening Stock</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={ingModal.currentStock}
                    onChange={(e) => setIngModal({ ...ingModal, currentStock: e.target.value })}
                    className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
              <div>
                <label className="block font-semibold mb-1">Minimum Stock Level</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={ingModal.minimumStock}
                  onChange={(e) => setIngModal({ ...ingModal, minimumStock: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Purchase Price (BDT per {ingModal.unit}) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={ingModal.purchasePrice}
                  onChange={(e) => setIngModal({ ...ingModal, purchasePrice: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Storage Location</label>
                <input
                  type="text"
                  value={ingModal.storageLocation}
                  onChange={(e) => setIngModal({ ...ingModal, storageLocation: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={ingModal.expiryDate || ''}
                  onChange={(e) => setIngModal({ ...ingModal, expiryDate: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Preferred Supplier</label>
                <select
                  value={ingModal.preferredSupplierId || ''}
                  onChange={(e) => setIngModal({ ...ingModal, preferredSupplierId: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                >
                  <option value="">None</option>
                  {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setIngModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>
                Save Ingredient
              </button>
            </div>
          </form>
        </Modal>
      )}

      {adjustModal && (
        <Modal
          title={`Adjust Stock — ${adjustModal.ingredient.name}`}
          theme={theme}
          onClose={() => setAdjustModal(null)}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleAdjustStock} className="space-y-4 text-xs">
            <p>
              Current Stock: <strong>{adjustModal.ingredient.currentStock} {adjustModal.ingredient.unit}</strong>
            </p>
            <div>
              <label className="block font-semibold mb-1">Adjustment Mode</label>
              <select
                value={adjustModal.mode}
                onChange={(e) => setAdjustModal({ ...adjustModal, mode: e.target.value })}
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              >
                <option value="stock_in">Stock In (+)</option>
                <option value="stock_out">Stock Out (-)</option>
                <option value="wastage">Damaged / Wastage (-)</option>
                <option value="physical_count">Physical Stock Count (Set Exact)</option>
              </select>
            </div>
            {adjustModal.mode === 'physical_count' ? (
              <div>
                <label className="block font-semibold mb-1">Counted Quantity ({adjustModal.ingredient.unit})</label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  required
                  value={adjustModal.newCount}
                  onChange={(e) => setAdjustModal({ ...adjustModal, newCount: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            ) : (
              <div>
                <label className="block font-semibold mb-1">Quantity ({adjustModal.ingredient.unit})</label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={adjustModal.quantity}
                  onChange={(e) => setAdjustModal({ ...adjustModal, quantity: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block font-semibold mb-1">Reason *</label>
              <input
                type="text"
                required
                value={adjustModal.reason}
                onChange={(e) => setAdjustModal({ ...adjustModal, reason: e.target.value })}
                placeholder="e.g., Spoilage, audit count, emergency purchase"
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdjustModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>
                Apply Adjustment
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
