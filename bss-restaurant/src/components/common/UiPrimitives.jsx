import { createPortal } from 'react-dom';
import { X, AlertTriangle, Calendar } from 'lucide-react';

export function PageBanner({
  icon: Icon,
  title,
  description,
  theme,
  actions,
}) {
  const isDark = Boolean(theme?.isDark);
  return (
    <div
      className="flex flex-col justify-between gap-4 rounded-2xl px-6 py-5 shadow-xs sm:flex-row sm:items-center sm:px-8 transition-colors duration-300"
      style={{
        background: isDark
          ? theme.bannerGradient
          : `linear-gradient(90deg, ${theme.panelBg} 0%, #ECFDF5 100%)`,
      }}
    >
      <div className="flex items-center gap-4">
        {Icon && (
          <div
            className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition-colors duration-300"
            style={{ backgroundColor: theme.primary }}
          >
            <Icon className="h-6 w-6" />
          </div>
        )}
        <div>
          <h1
            className="text-[22px] sm:text-[26px] font-semibold leading-tight transition-colors duration-300"
            style={{ color: theme.primary }}
          >
            {title}
          </h1>
          {description && (
            <p className="page-description mt-0.5 text-[13px] text-stone-700">
              {description}
            </p>
          )}
        </div>
      </div>

      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function Modal({
  title,
  theme,
  onClose,
  children,
  footer,
  maxWidth = 'max-w-2xl',
}) {
  const isDark = Boolean(theme?.isDark);
  return createPortal(
    <div
      className={`theme-accent-controls fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs ${
        isDark ? 'theme-dark' : ''
      }`}
      style={{ '--theme-accent': theme?.primary }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        className={`theme-modal animate-slide-fade flex max-h-[92vh] w-full ${maxWidth} flex-col overflow-hidden rounded-xl bg-white shadow-2xl`}
      >
        <header className="theme-modal-header flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <h2 className="text-lg font-bold text-stone-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer && (
          <footer className="theme-modal-footer flex items-center justify-end gap-3 border-t border-stone-200 bg-stone-50 px-6 py-3.5">
            {footer}
          </footer>
        )}
      </section>
    </div>,
    document.body
  );
}

export function ConfirmDialog({
  title = 'Confirm Action',
  message,
  confirmLabel = 'Confirm',
  danger = true,
  theme,
  onCancel,
  onConfirm,
  busy = false,
}) {
  return (
    <Modal
      title={title}
      theme={theme}
      onClose={onCancel}
      maxWidth="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-md border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="rounded-md px-4 py-2 text-xs font-semibold text-white shadow-xs cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: danger ? '#DC2626' : theme?.primary }}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
          <AlertTriangle className="h-5 w-5" />
        </span>
        <p className="text-sm text-stone-700 leading-relaxed">{message}</p>
      </div>
    </Modal>
  );
}

const BADGE_PALETTE = {
  green: 'bg-emerald-100 text-emerald-700 dark-badge-green',
  amber: 'bg-amber-100 text-amber-800',
  red: 'bg-red-100 text-red-700',
  blue: 'bg-sky-100 text-sky-700',
  stone: 'bg-stone-100 text-stone-700',
  purple: 'bg-violet-100 text-violet-700',
};

export function StatusBadge({ label, tone = 'stone', isDark = false }) {
  const darkMap = {
    green: 'bg-emerald-500/20 text-emerald-300',
    amber: 'bg-amber-500/20 text-amber-300',
    red: 'bg-red-500/20 text-red-300',
    blue: 'bg-sky-500/20 text-sky-300',
    stone: 'bg-slate-500/20 text-slate-300',
    purple: 'bg-violet-500/20 text-violet-300',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
        isDark ? darkMap[tone] || darkMap.stone : BADGE_PALETTE[tone] || BADGE_PALETTE.stone
      }`}
    >
      {label}
    </span>
  );
}

const DATE_PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'previous_month', label: 'Previous Month' },
  { id: 'this_year', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
];

export function DateRangeFilter({
  preset,
  startDate,
  endDate,
  onChange,
  isDark,
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
          isDark
            ? 'border-[#3B4563] bg-[#171C2E] text-white'
            : 'border-stone-300 bg-white text-stone-800'
        }`}
      >
        <Calendar className="h-4 w-4 opacity-60" />
        <select
          value={preset}
          onChange={(e) => onChange({ preset: e.target.value, startDate, endDate })}
          className="bg-transparent text-xs font-medium outline-none cursor-pointer"
        >
          {DATE_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      {preset === 'custom' && (
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={startDate || ''}
            onChange={(e) => onChange({ preset: 'custom', startDate: e.target.value, endDate })}
            className={`rounded-lg border px-2.5 py-1.5 text-xs outline-none ${
              isDark
                ? 'border-[#3B4563] bg-[#171C2E] text-white'
                : 'border-stone-300 bg-white text-stone-800'
            }`}
          />
          <span className="text-xs opacity-60">to</span>
          <input
            type="date"
            value={endDate || ''}
            onChange={(e) => onChange({ preset: 'custom', startDate, endDate: e.target.value })}
            className={`rounded-lg border px-2.5 py-1.5 text-xs outline-none ${
              isDark
                ? 'border-[#3B4563] bg-[#171C2E] text-white'
                : 'border-stone-300 bg-white text-stone-800'
            }`}
          />
        </div>
      )}
    </div>
  );
}

export function AlertBanner({ type = 'info', message, onDismiss }) {
  if (!message) return null;
  const styles =
    type === 'error'
      ? 'border-red-300 bg-red-50 text-red-700'
      : type === 'success'
        ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
        : 'border-amber-300 bg-amber-50 text-amber-800';
  return (
    <div className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium ${styles}`}>
      <span>{message}</span>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="ml-3 font-bold cursor-pointer">
          ×
        </button>
      )}
    </div>
  );
}
