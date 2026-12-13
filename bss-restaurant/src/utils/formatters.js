export function formatBDT(amount, showDecimals = true) {
  const num = Number(amount) || 0;
  const formatted = num.toLocaleString('en-BD', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  });
  return `৳${formatted}`;
}

export function formatDhakaDate(input) {
  if (!input) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(input));
}

export function formatDhakaDateTime(input) {
  if (!input) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(input));
}

export function formatDhakaTime(input) {
  if (!input) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(input));
}

export function getTodayDhakaISO() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

export function getCurrentMonthDhaka() {
  return getTodayDhakaISO().slice(0, 7);
}

export function printHtmlDocument(title, bodyHtml) {
  const win = window.open('', '_blank', 'width=850,height=900');
  if (!win) return;
  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1c1917; padding: 24px; max-width: 780px; margin: 0 auto; }
    h1, h2, h3 { margin: 0 0 6px; }
    .muted { color: #57534e; font-size: 12px; }
    .header { border-bottom: 2px solid #e7e5e4; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-start; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px; }
    th, td { border-bottom: 1px solid #e7e5e4; padding: 8px 6px; text-align: left; }
    th { background: #f5f5f4; font-weight: 600; }
    .right { text-align: right; }
    .totals { margin-top: 12px; width: 280px; margin-left: auto; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 3px 0; }
    .totals .grand { border-top: 2px solid #1c1917; font-weight: 700; font-size: 15px; padding-top: 6px; margin-top: 4px; }
    .footer { margin-top: 24px; border-top: 1px dashed #d6d3d1; padding-top: 12px; font-size: 12px; text-align: center; color: #57534e; }
    @media print { body { padding: 8px; } }
  </style>
</head>
<body>
  ${bodyHtml}
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
  win.document.close();
}
