import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Utensils,
  Plus,
  Pencil,
  Trash2,
  CloudUpload,
  Tag,
} from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatBDT } from '../utils/formatters';
import {
  PageBanner,
  Modal,
  ConfirmDialog,
  StatusBadge,
  AlertBanner,
} from '../components/common/UiPrimitives';

const EMPTY_FORM = {
  name: '',
  categoryId: '',
  description: '',
  price: '',
  discountType: 'None',
  discountValue: '',
  isAvailable: true,
  isSpecialOffer: false,
  offerLabel: '',
  prepTimeMinutes: 15,
  image: '',
  variants: [],
  addOns: [],
};

export default function FoodsPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { hasPermission } = useAuth();
  const fileInputRef = useRef(null);

  const [foods, setFoods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const loadData = useCallback(async () => {
    try {
      const [itemsRes, catsRes] = await Promise.all([
        api.get('/menu/items'),
        api.get('/menu/categories'),
      ]);
      setFoods(itemsRes.items || []);
      setCategories(catsRes.categories || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?._id || '' });
    setIsModalOpen(true);
  };

  const openEdit = (food) => {
    setEditingId(food._id);
    setForm({
      name: food.name,
      categoryId: food.categoryId?._id || food.categoryId || '',
      description: food.description || '',
      price: String(food.price),
      discountType: food.discountType || 'None',
      discountValue: String(food.discountValue || ''),
      isAvailable: Boolean(food.isAvailable),
      isSpecialOffer: Boolean(food.isSpecialOffer),
      offerLabel: food.offerLabel || '',
      prepTimeMinutes: food.prepTimeMinutes || 15,
      image: food.image || '',
      variants: food.variants || [],
      addOns: food.addOns || [],
    });
    setIsModalOpen(true);
  };

  const handleImageUpload = async (file) => {
    if (!file) return;
    try {
      const res = await api.uploadFile(file);
      setForm((prev) => ({ ...prev, image: res.url }));
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleSaveFood = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        price: Number(form.price) || 0,
        discountValue: Number(form.discountValue) || 0,
        prepTimeMinutes: Number(form.prepTimeMinutes) || 15,
      };
      if (editingId) {
        await api.put(`/menu/items/${editingId}`, payload);
        setNotice({ type: 'success', text: 'Menu item updated.' });
      } else {
        await api.post('/menu/items', payload);
        setNotice({ type: 'success', text: 'Menu item created.' });
      }
      setIsModalOpen(false);
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await api.post('/menu/categories', { name: newCategoryName });
      setNewCategoryName('');
      setIsCategoryModalOpen(false);
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleDeleteFood = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/menu/items/${deleteTarget._id}`);
      setDeleteTarget(null);
      setNotice({ type: 'success', text: 'Menu item removed.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const toggleAvailability = async (food) => {
    try {
      await api.put(`/menu/items/${food._id}`, { isAvailable: !food.isAvailable });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const filteredFoods = foods.filter((f) => {
    const matchCat = categoryFilter === 'All' || f.categoryName === categoryFilter;
    const q = searchQuery.toLowerCase();
    const matchSearch =
      !q || f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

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
        icon={Utensils}
        title="Menu Management"
        description="Manage food categories, pricing, variants, add-ons, special offers, and availability."
        theme={theme}
        actions={
          hasPermission('menu:manage') && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 cursor-pointer"
              >
                <Tag className="h-3.5 w-3.5" /> Add Category
              </button>
              <button
                type="button"
                onClick={openAdd}
                className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.primary }}
              >
                <Plus className="h-4 w-4" /> Add Menu Item
              </button>
            </div>
          )
        }
      />

      <AlertBanner
        type={notice.type}
        message={notice.text}
        onDismiss={() => setNotice({ type: 'info', text: '' })}
      />

      <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {['All', ...categories.map((c) => c.name)].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                  categoryFilter === cat ? 'text-white' : 'border border-stone-300'
                }`}
                style={categoryFilter === cat ? { backgroundColor: theme.primary } : undefined}
              >
                {cat}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search menu..."
            className="page-search w-56 rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200">
                <th className="py-2.5 px-3">Food Item</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Price / Final</th>
                <th className="py-2.5 px-3">Food Cost</th>
                <th className="py-2.5 px-3">Variants / Add-ons</th>
                <th className="py-2.5 px-3">Availability</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredFoods.map((food) => (
                <tr key={food._id}>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-3">
                      {food.image ? (
                        <img src={food.image} alt="" className="h-10 w-10 rounded-lg object-cover" />
                      ) : (
                        <span
                          className="flex h-10 w-10 items-center justify-center rounded-lg font-bold"
                          style={{ backgroundColor: theme.panelBg, color: theme.primary }}
                        >
                          {food.name.charAt(0)}
                        </span>
                      )}
                      <div>
                        <div className="font-semibold flex items-center gap-1.5">
                          {food.name}
                          {food.isSpecialOffer && (
                            <StatusBadge label={food.offerLabel || 'Offer'} tone="purple" isDark={isDark} />
                          )}
                        </div>
                        <div className="text-[11px] opacity-70 max-w-xs truncate">{food.description}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3">{food.categoryName}</td>
                  <td className="py-3 px-3">
                    <div className="font-bold">{formatBDT(food.discountedPrice)}</div>
                    {food.discount !== 'None' && (
                      <div className="text-[11px] opacity-65">
                        Base {formatBDT(food.price)} ({food.discount} off)
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <div>{formatBDT(food.productionCost || 0)}</div>
                    <div className="text-[11px] opacity-70">{food.foodCostPercentage || 0}% cost</div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="opacity-80">
                      {food.variants?.length || 0} variants, {food.addOns?.length || 0} add-ons
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <button
                      type="button"
                      disabled={!hasPermission('menu:manage')}
                      onClick={() => toggleAvailability(food)}
                      className="cursor-pointer"
                    >
                      <StatusBadge
                        label={food.isAvailable ? 'Available' : 'Unavailable'}
                        tone={food.isAvailable ? 'green' : 'red'}
                        isDark={isDark}
                      />
                    </button>
                  </td>
                  <td className="py-3 px-3 text-right space-x-1">
                    {hasPermission('menu:manage') && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(food)}
                          className="rounded p-1.5 hover:bg-stone-100 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(food)}
                          className="rounded p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <Modal
          title={editingId ? 'Edit Menu Item' : 'Add Menu Item'}
          theme={theme}
          onClose={() => setIsModalOpen(false)}
          maxWidth="max-w-2xl"
        >
          <form onSubmit={handleSaveFood} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-semibold mb-1">Food Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Description</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Selling Price (BDT) *</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Discount Type</label>
                  <select
                    value={form.discountType}
                    onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                    className="w-full rounded border border-stone-300 px-2 py-2 text-sm"
                  >
                    <option value="None">None</option>
                    <option value="Percentage">%</option>
                    <option value="Fixed">৳ Fixed</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Value</label>
                  <input
                    type="number"
                    min="0"
                    disabled={form.discountType === 'None'}
                    value={form.discountValue}
                    onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                    className="w-full rounded border border-stone-300 px-2 py-2 text-sm disabled:opacity-50"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isAvailable}
                  onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })}
                />
                <span>Available for Sale</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isSpecialOffer}
                  onChange={(e) => setForm({ ...form, isSpecialOffer: e.target.checked })}
                />
                <span>Special Offer</span>
              </label>
              {form.isSpecialOffer && (
                <input
                  type="text"
                  placeholder="Offer badge (e.g. Chef Special)"
                  value={form.offerLabel}
                  onChange={(e) => setForm({ ...form, offerLabel: e.target.value })}
                  className="rounded border border-stone-300 px-2.5 py-1 text-xs"
                />
              )}
            </div>

            {/* Variants Builder */}
            <div className="border-t border-stone-200 pt-3">
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold">Variants</span>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, variants: [...form.variants, { name: '', priceDelta: 0 }] })}
                  className="font-semibold cursor-pointer"
                  style={{ color: theme.primary }}
                >
                  + Add Variant
                </button>
              </div>
              {form.variants.map((v, idx) => (
                <div key={idx} className="flex gap-2 mb-2">
                  <input
                    type="text"
                    placeholder="Variant name (e.g. Large)"
                    value={v.name}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx].name = e.target.value;
                      setForm({ ...form, variants: next });
                    }}
                    className="flex-1 rounded border border-stone-300 px-2.5 py-1.5"
                  />
                  <input
                    type="number"
                    placeholder="Price +/-"
                    value={v.priceDelta}
                    onChange={(e) => {
                      const next = [...form.variants];
                      next[idx].priceDelta = Number(e.target.value);
                      setForm({ ...form, variants: next });
                    }}
                    className="w-28 rounded border border-stone-300 px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, variants: form.variants.filter((_, i) => i !== idx) })}
                    className="text-red-500 px-2 cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            {/* Add-ons Builder */}
            <div className="border-t border-stone-200 pt-3">
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold">Add-ons</span>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, addOns: [...form.addOns, { name: '', price: 0 }] })}
                  className="font-semibold cursor-pointer"
                  style={{ color: theme.primary }}
                >
                  + Add Add-on
                </button>
              </div>
              {form.addOns.map((a, idx) => (
                <div key={idx} className="flex gap-2 mb-2">
                  <input
                    type="text"
                    placeholder="Add-on name (e.g. Extra Cheese)"
                    value={a.name}
                    onChange={(e) => {
                      const next = [...form.addOns];
                      next[idx].name = e.target.value;
                      setForm({ ...form, addOns: next });
                    }}
                    className="flex-1 rounded border border-stone-300 px-2.5 py-1.5"
                  />
                  <input
                    type="number"
                    placeholder="Price"
                    value={a.price}
                    onChange={(e) => {
                      const next = [...form.addOns];
                      next[idx].price = Number(e.target.value);
                      setForm({ ...form, addOns: next });
                    }}
                    className="w-28 rounded border border-stone-300 px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, addOns: form.addOns.filter((_, i) => i !== idx) })}
                    className="text-red-500 px-2 cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded border border-dashed border-stone-300 px-3 py-2 cursor-pointer"
              >
                <CloudUpload className="h-4 w-4" /> Upload Food Photo
              </button>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setIsModalOpen(false)} className="rounded border px-4 py-2 font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>
                {editingId ? 'Save Changes' : 'Create Item'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {isCategoryModalOpen && (
        <Modal title="Add Food Category" theme={theme} onClose={() => setIsCategoryModalOpen(false)} maxWidth="max-w-sm">
          <form onSubmit={handleCreateCategory} className="space-y-4 text-xs">
            <input
              type="text"
              required
              placeholder="Category name (e.g. Beverages)"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setIsCategoryModalOpen(false)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Add</button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Remove Menu Item"
          message={`Deactivate "${deleteTarget.name}" from the active menu?`}
          confirmLabel="Remove"
          theme={theme}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDeleteFood}
        />
      )}
    </div>
  );
}
