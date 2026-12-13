import { useState, useEffect, useCallback } from 'react';
import { ChefHat, Clock, AlertTriangle, RefreshCw } from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { PageBanner, StatusBadge, AlertBanner } from '../components/common/UiPrimitives';

const NEXT_STATUS = {
  Pending: 'Preparing',
  Confirmed: 'Preparing',
  Preparing: 'Prepared to Serve',
  'Prepared to Serve': 'Served',
};

export default function KitchenDisplayPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { settings, hasPermission } = useAuth();

  const [orders, setOrders] = useState([]);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    try {
      const res = await api.get('/orders/kitchen');
      setOrders(res.orders || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    const init = setTimeout(loadOrders, 0);
    const poll = setInterval(loadOrders, 15000);
    const tick = setInterval(() => setNow(Date.now()), 10000);
    return () => {
      clearTimeout(init);
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [loadOrders]);

  const handleAdvance = async (orderId, status) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status });
      loadOrders();
    } catch (err) {
      setError(err.message);
    }
  };

  const delayedThreshold = settings?.alertsConfig?.delayedOrderMinutes || 20;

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
        icon={ChefHat}
        title="Kitchen Display System (KDS)"
        description="Live preparation queue with item instructions, prep timers, and delayed order alerts."
        theme={theme}
        actions={
          <button
            type="button"
            onClick={loadOrders}
            className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Queue
          </button>
        }
      />

      <AlertBanner type="error" message={error} onDismiss={() => setError('')} />

      {orders.length === 0 ? (
        <div className={`rounded-xl border p-12 text-center text-sm opacity-70 ${cardClass}`}>
          No active orders in the kitchen queue right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {orders.map((o) => {
            const elapsedMins = Math.max(
              0,
              Math.floor((now - new Date(o.createdAt).getTime()) / 60000)
            );
            const isDelayed = elapsedMins >= delayedThreshold && o.status !== 'Prepared to Serve';
            const nextStep = NEXT_STATUS[o.status];

            return (
              <div
                key={o._id}
                className={`flex flex-col justify-between rounded-xl border-2 p-4 shadow-xs ${cardClass}`}
                style={{ borderColor: isDelayed ? '#DC2626' : undefined }}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 border-b border-stone-200 pb-2.5">
                    <div>
                      <h3 className="text-base font-extrabold">{o.orderNumber}</h3>
                      <p className="text-xs opacity-75">
                        {o.orderType} {o.tableName ? `• ${o.tableName}` : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <StatusBadge
                        label={o.status === 'Prepared to Serve' ? 'Ready' : o.status}
                        tone={o.status === 'Prepared to Serve' ? 'green' : o.status === 'Preparing' ? 'amber' : 'blue'}
                        isDark={isDark}
                      />
                      <div className={`mt-1 flex items-center justify-end gap-1 text-[11px] font-semibold ${isDelayed ? 'text-red-500' : 'opacity-70'}`}>
                        {isDelayed ? <AlertTriangle className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                        {elapsedMins}m elapsed {isDelayed ? '(DELAYED)' : ''}
                      </div>
                    </div>
                  </div>

                  <ul className="mt-3 space-y-2 text-xs">
                    {(o.items || []).map((item, idx) => (
                      <li key={idx} className="rounded-lg bg-stone-50 p-2.5">
                        <div className="flex justify-between font-bold">
                          <span>{item.name} {item.variantName ? `(${item.variantName})` : ''}</span>
                          <span className="text-sm" style={{ color: theme.primary }}>×{item.qty}</span>
                        </div>
                        {item.addOns?.length > 0 && (
                          <p className="text-[11px] opacity-75">+ {item.addOns.map((a) => a.name).join(', ')}</p>
                        )}
                        {item.specialInstructions && (
                          <p className="mt-1 text-[11px] font-semibold text-amber-700">
                            Note: {item.specialInstructions}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>

                  {o.notes && (
                    <p className="mt-2 rounded bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                      Order Note: {o.notes}
                    </p>
                  )}
                </div>

                {nextStep && hasPermission('kitchen:update', 'orders:update') && (
                  <button
                    type="button"
                    onClick={() => handleAdvance(o._id, nextStep)}
                    className="mt-4 w-full rounded-lg py-2.5 text-xs font-bold uppercase text-white cursor-pointer"
                    style={{ backgroundColor: nextStep === 'Prepared to Serve' ? '#16A34A' : theme.primary }}
                  >
                    Mark as {nextStep === 'Prepared to Serve' ? 'Ready to Serve' : nextStep}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
