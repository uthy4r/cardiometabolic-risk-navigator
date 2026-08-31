/**
 * App shell: view routing between the CHW Dashboard and the Chat Intake
 * simulator, plus the demo-data reset control.
 */
window.CRN = window.CRN || {};

CRN.Main = (function () {
  function showView(name) {
    const isDashboard = name === 'dashboard';
    document.getElementById('view-dashboard').hidden = !isDashboard;
    document.getElementById('view-intake').hidden = isDashboard;
    document.getElementById('nav-dashboard').classList.toggle('is-active', isDashboard);
    document.getElementById('nav-intake').classList.toggle('is-active', !isDashboard);

    if (isDashboard) {
      CRN.Dashboard.render();
    } else {
      CRN.ChatIntake.render();
    }
  }

  function init() {
    CRN.Store.init();

    document.getElementById('nav-dashboard').addEventListener('click', () => showView('dashboard'));
    document.getElementById('nav-intake').addEventListener('click', () => showView('intake'));

    document.getElementById('reset-data-btn').addEventListener('click', () => {
      const ok = window.confirm('Reset demo data? This will discard any patients added via chat intake and restore the original 9 seed patients. This only affects data stored in this browser.');
      if (!ok) return;
      CRN.Store.resetToSeed();
      showView('dashboard');
    });

    document.getElementById('patient-detail-overlay').addEventListener('click', (e) => {
      if (e.target.id === 'patient-detail-overlay') CRN.Dashboard.closeDetail();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') CRN.Dashboard.closeDetail();
    });

    showView('dashboard');
  }

  return { init, showView };
})();

document.addEventListener('DOMContentLoaded', CRN.Main.init);
