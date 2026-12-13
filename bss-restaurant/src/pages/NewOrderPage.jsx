import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Minus,
  ShoppingBag,
  Printer,
  Trash2,
  UserPlus,
  CreditCard,
} from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatBDT } from '../utils/formatters';
import { printOrderReceipt } from '../components/receipts/PrintDocuments';
import { Modal, AlertBanner, StatusBadge } from '../components/common/UiPrimitives';

export default function NewOrderPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { settings, hasPermission } = useAuth();

  const [tables, setTables] = useState([]);
  const [foods, setFoods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [orderType, setOrderType] = useState('Dine-In');
  const [selectedTableId, setSelectedTableId] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [foodSearch, setFoodSearch] = useState('');

  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('Walk-in Guest');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [saveCustomer, setSaveCustomer] = useState(false);

  const [cart, setCart] = useState([]);
  const [discountType, setDiscountType] = useState('None');
  const [discountValue, setDiscountValue] = useState(0);
  const [orderNotes, setOrderNotes] = useState('');

  // Split payment lines
  const [payments, setPayments] = useState([{ paymentMethod: 'cash', amount: '', reference: '' }]);
  const [allowNegativeStock, setAllowNegativeStock] = useState(false);

  const [customizingFood, setCustomizingFood] = useState(null);
  const [lastCompletedOrder, setLastCompletedOrder] = useState(null);
  const [notice, setNotice] = useState({ type: 'info', text: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadPosData = useCallback(async () => {
    try {
      const [tblRes, foodRes, catRes, custRes] = await Promise.all([
        api.get('/tables'),
        api.get('/menu/items?availableOnly=true'),
        api.get('/menu/categories'),
        api.get('/customers').catch(() => ({ customers: [] })),
      ]);
      setTables(tblRes.tables || []);
      setFoods(foodRes.items || []);
      setCategories(catRes.categories || []);
      setCustomers(custRes.customers || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(loadPosData, 0);
    return () => clearTimeout(t);
  }, [loadPosData]);

  const paymentMethods = (settings?.paymentMethods || []).filter((m) => m.enabled);

  const filteredFoods = foods.filter((f) => {
    const matchCat = selectedCategory === 'All' || f.categoryName === selectedCategory;
    const q = foodSearch.trim().toLowerCase();
    const matchSearch = !q || f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const addToCart = (food, variantName = '', addOns = [], specialInstructions = '') => {
    const variant = (food.variants || []).find((v) => v.name === variantName);
    const variantDelta = variant ? Number(variant.priceDelta) || 0 : 0;
    const addOnSum = addOns.reduce((s, a) => s + (Number(a.price) || 0), 0);
    const unitRate = Math.max(0, (food.discountedPrice ?? food.price) + variantDelta + addOnSum);
    const lineKey = `${food._id}|${variantName}|${addOns.map((a) => a.name).sort().join(',')}|${specialInstructions}`;

    setCart((prev) => {
      const existing = prev.find((i) => i.lineKey === lineKey);
      if (existing) {
        return prev.map((i) => (i.lineKey === lineKey ? { ...i, qty: i.qty + 1 } : i));
      }
      return [
        ...prev,
        {
          lineKey,
          foodId: food._id,
          name: food.name,
          image: food.image,
          variantName,
          addOns,
          specialInstructions,
          unitRate,
          qty: 1,
        },
      ];
    });
  };

  const handleFoodClick = (food) => {
    if ((food.variants?.length || 0) > 0 || (food.addOns?.length || 0) > 0) {
      setCustomizingFood({
        food,
        variantName: food.variants?.[0]?.name || '',
        selectedAddOns: [],
        specialInstructions: '',
      });
    } else {
      addToCart(food);
    }
  };

  const updateCartQty = (lineKey, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.lineKey === lineKey ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const subtotal = cart.reduce((sum, i) => sum + i.unitRate * i.qty, 0);
  const discountAmount =
    discountType === 'Percentage'
      ? (subtotal * Math.min(100, Math.max(0, Number(discountValue) || 0))) / 100
      : discountType === 'Fixed'
        ? Math.min(subtotal, Math.max(0, Number(discountValue) || 0))
        : 0;
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const vatRate = Number(settings?.vatRate) || 0;
  const serviceRate = Number(settings?.serviceChargeRate) || 0;
  const serviceCharge = (afterDiscount * serviceRate) / 100;
  const vatAmount = settings?.vatInclusive
    ? (afterDiscount * vatRate) / (100 + vatRate)
    : (afterDiscount * vatRate) / 100;
  const grandTotal = settings?.vatInclusive
    ? afterDiscount + serviceCharge
    : afterDiscount + vatAmount + serviceCharge;

  const handleSelectCustomer = (id) => {
    setCustomerId(id);
    const c = customers.find((item) => item._id === id);
    if (c) {
      setCustomerName(c.name);
      setCustomerPhone(c.phone);
      setDeliveryAddress(c.address || '');
      setSaveCustomer(false);
    } else {
      setCustomerName('Walk-in Guest');
      setCustomerPhone('');
      setDeliveryAddress('');
    }
  };

  const handleSubmitOrder = async (withPayment = false) => {
    if (cart.length === 0) {
      setNotice({ type: 'error', text: 'Add at least one food item to the order.' });
      return;
    }
    if (orderType === 'Dine-In' && !selectedTableId) {
      setNotice({ type: 'error', text: 'Select an available table for Dine-In orders.' });
      return;
    }

    const validPayments = withPayment
      ? payments
          .filter((p) => Number(p.amount) > 0)
          .map((p) => ({
            paymentMethod: p.paymentMethod,
            amount: Number(p.amount),
            reference: p.reference || '',
            idempotencyKey: `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          }))
      : [];

    if (withPayment && validPayments.length === 0) {
      // Auto-fill full grandTotal into first payment row if empty
      validPayments.push({
        paymentMethod: payments[0]?.paymentMethod || 'cash',
        amount: Number(grandTotal.toFixed(2)),
        reference: payments[0]?.reference || '',
        idempotencyKey: `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
    }

    setSubmitting(true);
    setNotice({ type: 'info', text: '' });
    try {
      const res = await api.post('/orders', {
        orderType,
        tableId: orderType === 'Dine-In' ? selectedTableId : null,
        customerId: customerId || null,
        customerName: customerName.trim() || 'Walk-in Guest',
        customerPhone: customerPhone.trim(),
        deliveryAddress: deliveryAddress.trim(),
        saveCustomer,
        items: cart.map((i) => ({
          foodId: i.foodId,
          qty: i.qty,
          variantName: i.variantName,
          addOns: i.addOns,
          specialInstructions: i.specialInstructions,
        })),
        discountType,
        discountValue: Number(discountValue) || 0,
        payments: validPayments,
        allowNegativeStock,
        notes: orderNotes,
      });

      setLastCompletedOrder(res.order);
      setNotice({
        type: 'success',
        text: `Order ${res.order.orderNumber} created (${res.order.status}, ${res.order.paymentStatus}).`,
      });
      setCart([]);
      setSelectedTableId('');
      setDiscountType('None');
      setDiscountValue(0);
      setOrderNotes('');
      setPayments([{ paymentMethod: 'cash', amount: '', reference: '' }]);
      loadPosData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const surfaceClass = isDark
    ? 'border-[#333C56] bg-[#293046] text-white'
    : 'border-stone-200 bg-white text-stone-900';

  return (
    <div
      className={`theme-accent-controls animate-slide-fade mx-auto max-w-[1520px] space-y-4 ${
        isDark ? 'theme-dark' : ''
      }`}
      style={{ '--theme-accent': theme.primary }}
    >
      <AlertBanner
        type={notice.type}
        message={notice.text}
        onDismiss={() => setNotice({ type: 'info', text: '' })}
      />

      {lastCompletedOrder && (
        <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${surfaceClass}`}>
          <div className="text-xs">
            <span className="font-bold">{lastCompletedOrder.orderNumber}</span> •{' '}
            {lastCompletedOrder.customerName} • Total:{' '}
            <span className="font-bold">{formatBDT(lastCompletedOrder.totalAmount)}</span>{' '}
            <StatusBadge label={lastCompletedOrder.paymentStatus} tone="green" isDark={isDark} />
          </div>
          <button
            type="button"
            onClick={() => printOrderReceipt(lastCompletedOrder, settings)}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: theme.primary }}
          >
            <Printer className="h-3.5 w-3.5" /> Print Receipt
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Order Type & Table / Customer */}
        <div className={`rounded-2xl border p-4 shadow-xs lg:col-span-3 space-y-4 ${surfaceClass}`}>
          <div>
            <h2 className="text-sm font-bold mb-2">Order Channel</h2>
            <div className="grid grid-cols-3 gap-1.5">
              {['Dine-In', 'Takeaway', 'Delivery'].map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setOrderType(type)}
                  className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                    orderType === type
                      ? 'text-white shadow-xs'
                      : 'border border-stone-200 hover:bg-stone-100'
                  }`}
                  style={orderType === type ? { backgroundColor: theme.primary } : undefined}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {orderType === 'Dine-In' && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider opacity-70 mb-2">
                Select Table
              </h3>
              <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                {tables.map((t) => {
                  const selectable = t.status === 'Available' || t.status === 'Reserved';
                  const selected = selectedTableId === t._id;
                  return (
                    <button
                      key={t._id}
                      type="button"
                      disabled={!selectable}
                      onClick={() => setSelectedTableId(t._id)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                        selected ? 'shadow-xs' : 'border-stone-200'
                      }`}
                      style={
                        selected
                          ? { borderColor: theme.primary, backgroundColor: isDark ? '#1B2138' : theme.panelBg }
                          : undefined
                      }
                    >
                      <div>
                        <p className="font-semibold">{t.name}</p>
                        <p className="text-[11px] opacity-70">{t.seats} seats • {t.section}</p>
                      </div>
                      <StatusBadge
                        label={t.status}
                        tone={t.status === 'Available' ? 'green' : t.status === 'Reserved' ? 'amber' : 'red'}
                        isDark={isDark}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="border-t border-stone-200 pt-3 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider opacity-70">Customer</h3>
            <select
              value={customerId}
              onChange={(e) => handleSelectCustomer(e.target.value)}
              className="w-full rounded-md border border-stone-300 bg-transparent px-2.5 py-2 text-xs outline-none"
            >
              <option value="">Walk-in / New Guest</option>
              {customers.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.phone}) — {c.loyaltyPoints} pts
                </option>
              ))}
            </select>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer name"
              className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-xs outline-none"
            />
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Phone (e.g. 017XXXXXXXX)"
              className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-xs outline-none"
            />
            {orderType === 'Delivery' && (
              <textarea
                rows={2}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Delivery address..."
                className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-xs outline-none"
              />
            )}
            {!customerId && customerPhone.trim() && (
              <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveCustomer}
                  onChange={(e) => setSaveCustomer(e.target.checked)}
                />
                <UserPlus className="h-3.5 w-3.5" /> Save customer profile for loyalty
              </label>
            )}
          </div>
        </div>

        {/* Center: Menu Catalog */}
        <div className={`rounded-2xl border p-4 shadow-xs lg:col-span-5 flex flex-col ${surfaceClass}`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-bold">Menu Items</h2>
            <input
              type="search"
              value={foodSearch}
              onChange={(e) => setFoodSearch(e.target.value)}
              placeholder="Search food..."
              className="w-full sm:w-52 rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {['All', ...categories.map((c) => c.name)].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                  selectedCategory === cat ? 'text-white' : 'border border-stone-200'
                }`}
                style={selectedCategory === cat ? { backgroundColor: theme.primary } : undefined}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 max-h-[600px] overflow-y-auto pr-1">
            {filteredFoods.map((food) => (
              <button
                key={food._id}
                type="button"
                onClick={() => handleFoodClick(food)}
                className={`flex items-center gap-3 rounded-xl border border-stone-200 p-3 text-left transition-all hover:shadow-sm cursor-pointer ${
                  isDark ? 'hover:bg-[#333C56]' : 'hover:bg-stone-50'
                }`}
              >
                {food.image ? (
                  <img src={food.image} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg text-base font-bold"
                    style={{ backgroundColor: theme.panelBg, color: theme.primary }}
                  >
                    {food.name.charAt(0)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{food.name}</p>
                  <p className="truncate text-[11px] opacity-70">{food.categoryName}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-xs font-bold" style={{ color: theme.primary }}>
                      {formatBDT(food.discountedPrice)}
                    </span>
                    {food.discount !== 'None' && (
                      <span className="text-[11px] line-through opacity-50">
                        {formatBDT(food.price)}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Cart, Tax, Split Payment & Checkout */}
        <div className={`rounded-2xl border p-4 shadow-xs lg:col-span-4 flex flex-col justify-between space-y-4 ${surfaceClass}`}>
          <div>
            <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
              <h2 className="text-base font-bold flex items-center gap-2">
                <ShoppingBag className="h-4 w-4" style={{ color: theme.primary }} />
                Current Bill ({cart.reduce((s, i) => s + i.qty, 0)})
              </h2>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs text-red-500 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="mt-3 max-h-56 overflow-y-auto space-y-2 pr-1">
              {cart.length === 0 ? (
                <p className="py-10 text-center text-xs opacity-60">
                  Select items from the menu to build an order.
                </p>
              ) : (
                cart.map((item) => (
                  <div key={item.lineKey} className="rounded-lg border border-stone-200 p-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">{item.name}</p>
                        {item.variantName && <p className="text-[11px] opacity-70">{item.variantName}</p>}
                        {item.addOns?.length > 0 && (
                          <p className="text-[11px] opacity-70">
                            + {item.addOns.map((a) => a.name).join(', ')}
                          </p>
                        )}
                        {item.specialInstructions && (
                          <p className="text-[11px] italic opacity-75">Note: {item.specialInstructions}</p>
                        )}
                      </div>
                      <span className="font-bold">{formatBDT(item.unitRate * item.qty)}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="opacity-70">{formatBDT(item.unitRate)} each</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.lineKey, -1)}
                          className="rounded border border-stone-300 p-1 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-4 text-center font-bold">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.lineKey, 1)}
                          className="rounded border border-stone-300 p-1 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3 border-t border-stone-200 pt-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Order Discount</label>
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value)}
                  className="w-full rounded border border-stone-300 bg-transparent px-2 py-1.5 text-xs outline-none"
                >
                  <option value="None">None</option>
                  <option value="Percentage">Percentage (%)</option>
                  <option value="Fixed">Fixed (৳)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Value</label>
                <input
                  type="number"
                  min="0"
                  disabled={discountType === 'None'}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="w-full rounded border border-stone-300 bg-transparent px-2 py-1.5 text-xs outline-none disabled:opacity-50"
                />
              </div>
            </div>

            <input
              type="text"
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              placeholder="Kitchen / order notes..."
              className="w-full rounded border border-stone-300 bg-transparent px-2.5 py-1.5 text-xs outline-none"
            />

            <div className="space-y-1 rounded-lg bg-stone-50 p-3">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatBDT(subtotal)}</span></div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount</span><span>-{formatBDT(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>VAT ({vatRate}%{settings?.vatInclusive ? ' incl.' : ''})</span>
                <span>{formatBDT(vatAmount)}</span>
              </div>
              {serviceRate > 0 && (
                <div className="flex justify-between">
                  <span>Service Charge ({serviceRate}%)</span>
                  <span>{formatBDT(serviceCharge)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-stone-200 pt-1.5 text-sm font-bold">
                <span>Payable Total</span>
                <span style={{ color: theme.primary }}>{formatBDT(grandTotal)}</span>
              </div>
            </div>

            {/* Split / Partial Payment Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold flex items-center gap-1">
                  <CreditCard className="h-3.5 w-3.5" /> Split / Payment Lines
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPayments((prev) => [...prev, { paymentMethod: 'bkash', amount: '', reference: '' }])
                  }
                  className="text-[11px] font-semibold cursor-pointer"
                  style={{ color: theme.primary }}
                >
                  + Add Split
                </button>
              </div>
              {payments.map((p, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <select
                    value={p.paymentMethod}
                    onChange={(e) => {
                      const next = [...payments];
                      next[idx].paymentMethod = e.target.value;
                      setPayments(next);
                    }}
                    className="col-span-5 rounded border border-stone-300 bg-transparent px-1.5 py-1.5 text-[11px]"
                  >
                    {paymentMethods.map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder={grandTotal.toFixed(0)}
                    value={p.amount}
                    onChange={(e) => {
                      const next = [...payments];
                      next[idx].amount = e.target.value;
                      setPayments(next);
                    }}
                    className="col-span-5 rounded border border-stone-300 bg-transparent px-2 py-1.5 text-[11px]"
                  />
                  {payments.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPayments((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-2 flex justify-center text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {hasPermission('inventory:allow_negative') && (
              <label className="inline-flex items-center gap-2 text-[11px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowNegativeStock}
                  onChange={(e) => setAllowNegativeStock(e.target.checked)}
                />
                <span>Allow negative stock override (authorized)</span>
              </label>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={submitting || cart.length === 0}
                onClick={() => handleSubmitOrder(false)}
                className="rounded-lg border border-stone-300 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Place Order (Pay Later)
              </button>
              <button
                type="button"
                disabled={submitting || cart.length === 0}
                onClick={() => handleSubmitOrder(true)}
                className="rounded-lg py-2.5 text-xs font-semibold text-white shadow-sm cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: theme.primary, color: theme.buttonText }}
              >
                {submitting ? 'Processing...' : 'Pay & Complete'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Variant & Add-on Picker Modal */}
      {customizingFood && (
        <Modal
          title={`Customize ${customizingFood.food.name}`}
          theme={theme}
          onClose={() => setCustomizingFood(null)}
          maxWidth="max-w-md"
          footer={
            <>
              <button
                type="button"
                onClick={() => setCustomizingFood(null)}
                className="rounded-md border border-stone-300 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  addToCart(
                    customizingFood.food,
                    customizingFood.variantName,
                    customizingFood.selectedAddOns,
                    customizingFood.specialInstructions
                  );
                  setCustomizingFood(null);
                }}
                className="rounded-md px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.primary }}
              >
                Add to Order
              </button>
            </>
          }
        >
          <div className="space-y-4 text-xs">
            {(customizingFood.food.variants || []).length > 0 && (
              <div>
                <p className="font-bold mb-1.5">Size / Variant</p>
                <div className="space-y-1.5">
                  {customizingFood.food.variants.map((v) => (
                    <label key={v.name} className="flex items-center justify-between rounded border border-stone-200 px-3 py-2 cursor-pointer">
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="variant"
                          checked={customizingFood.variantName === v.name}
                          onChange={() => setCustomizingFood({ ...customizingFood, variantName: v.name })}
                        />
                        {v.name}
                      </span>
                      <span>{v.priceDelta >= 0 ? `+${formatBDT(v.priceDelta)}` : formatBDT(v.priceDelta)}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {(customizingFood.food.addOns || []).length > 0 && (
              <div>
                <p className="font-bold mb-1.5">Add-ons</p>
                <div className="space-y-1.5">
                  {customizingFood.food.addOns.map((a) => {
                    const checked = customizingFood.selectedAddOns.some((x) => x.name === a.name);
                    return (
                      <label key={a.name} className="flex items-center justify-between rounded border border-stone-200 px-3 py-2 cursor-pointer">
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...customizingFood.selectedAddOns, a]
                                : customizingFood.selectedAddOns.filter((x) => x.name !== a.name);
                              setCustomizingFood({ ...customizingFood, selectedAddOns: next });
                            }}
                          />
                          {a.name}
                        </span>
                        <span>+{formatBDT(a.price)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <p className="font-bold mb-1.5">Special Instructions</p>
              <input
                type="text"
                value={customizingFood.specialInstructions}
                onChange={(e) =>
                  setCustomizingFood({ ...customizingFood, specialInstructions: e.target.value })
                }
                placeholder="e.g., Less spicy, no onions"
                className="w-full rounded border border-stone-300 px-3 py-2 text-xs outline-none"
              />
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
