/* Cardiometabolic Risk Navigator — shared date/id utilities */
window.CRN = window.CRN || {};

CRN.Utils = (function () {
  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function isoDaysAgo(n) {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  }

  // Whole days between an ISO date string and now (positive = in the past)
  function daysBetween(isoDateStr) {
    const then = new Date(isoDateStr + 'T00:00:00');
    const now = new Date();
    const ms = now.setHours(0, 0, 0, 0) - then.setHours(0, 0, 0, 0);
    return Math.round(ms / 86400000);
  }

  function formatDate(isoDateStr) {
    if (!isoDateStr) return '—';
    const d = new Date(isoDateStr + 'T00:00:00');
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function genId(prefix) {
    return (prefix || 'p') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  return { todayISO, isoDaysAgo, daysBetween, formatDate, genId, escapeHtml };
})();
