const DHAKA_TIMEZONE = 'Asia/Dhaka';

/**
 * Returns YYYY-MM-DD in Asia/Dhaka timezone for any Date/timestamp.
 */
export function toDhakaDateString(input = new Date()) {
  const date = new Date(input);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: DHAKA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

/**
 * Returns start and end Date (UTC instants) corresponding to Dhaka local YYYY-MM-DD bounds.
 * Asia/Dhaka is UTC+06:00 with no DST.
 */
export function dhakaDayStart(dateStr) {
  return new Date(`${dateStr}T00:00:00.000+06:00`);
}

export function dhakaDayEnd(dateStr) {
  return new Date(`${dateStr}T23:59:59.999+06:00`);
}

export function resolveDateRange({ preset = 'this_month', startDate, endDate } = {}) {
  const todayStr = toDhakaDateString(new Date());
  const [y, m, d] = todayStr.split('-').map(Number);

  if (preset === 'custom' && startDate && endDate) {
    const start = dhakaDayStart(startDate);
    const end = dhakaDayEnd(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new Error('Invalid custom date range');
    }
    return { start, end, preset: 'custom', startDate, endDate };
  }

  switch (preset) {
    case 'today': {
      return {
        start: dhakaDayStart(todayStr),
        end: dhakaDayEnd(todayStr),
        preset,
        startDate: todayStr,
        endDate: todayStr,
      };
    }
    case 'yesterday': {
      const dt = new Date(Date.UTC(y, m - 1, d - 1));
      const str = dt.toISOString().slice(0, 10);
      return {
        start: dhakaDayStart(str),
        end: dhakaDayEnd(str),
        preset,
        startDate: str,
        endDate: str,
      };
    }
    case 'this_week': {
      // Saturday or Monday? In Bangladesh business weeks often start Saturday or Sunday/Monday.
      // Let's use last 7 days ending today or current week starting Saturday/Sunday; standard ISO week Monday-Sunday:
      const dt = new Date(Date.UTC(y, m - 1, d));
      const dayOfWeek = dt.getUTCDay(); // 0=Sun..6=Sat
      const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      const startDt = new Date(Date.UTC(y, m - 1, d - diffToMonday));
      const startStr = startDt.toISOString().slice(0, 10);
      return {
        start: dhakaDayStart(startStr),
        end: dhakaDayEnd(todayStr),
        preset,
        startDate: startStr,
        endDate: todayStr,
      };
    }
    case 'previous_month': {
      const prevMonthLastDay = new Date(Date.UTC(y, m - 1, 0));
      const prevYear = prevMonthLastDay.getUTCFullYear();
      const prevMonth = String(prevMonthLastDay.getUTCMonth() + 1).padStart(2, '0');
      const startStr = `${prevYear}-${prevMonth}-01`;
      const endStr = prevMonthLastDay.toISOString().slice(0, 10);
      return {
        start: dhakaDayStart(startStr),
        end: dhakaDayEnd(endStr),
        preset,
        startDate: startStr,
        endDate: endStr,
      };
    }
    case 'this_year': {
      const startStr = `${y}-01-01`;
      return {
        start: dhakaDayStart(startStr),
        end: dhakaDayEnd(todayStr),
        preset,
        startDate: startStr,
        endDate: todayStr,
      };
    }
    case 'this_month':
    default: {
      const startStr = `${y}-${String(m).padStart(2, '0')}-01`;
      return {
        start: dhakaDayStart(startStr),
        end: dhakaDayEnd(todayStr),
        preset: 'this_month',
        startDate: startStr,
        endDate: todayStr,
      };
    }
  }
}

export function formatDhakaDate(input) {
  if (!input) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: DHAKA_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(input));
}
