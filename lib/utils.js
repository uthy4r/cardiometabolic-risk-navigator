// Shared date helpers — used by both the API routes (server) and React
// components (client) that render dates.

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function isoDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

// Whole days between an ISO date string and now (positive = in the past)
export function daysBetween(isoDateStr) {
  const then = new Date(isoDateStr + 'T00:00:00');
  const now = new Date();
  const ms = now.setHours(0, 0, 0, 0) - then.setHours(0, 0, 0, 0);
  return Math.round(ms / 86400000);
}

export function formatDate(isoDateStr) {
  if (!isoDateStr) return '—';
  const d = new Date(isoDateStr + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
