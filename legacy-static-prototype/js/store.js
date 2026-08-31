/**
 * Persistence layer — localStorage stands in for a real database in this
 * prototype (see README for what a live pilot would need instead).
 */
window.CRN = window.CRN || {};

CRN.Store = (function () {
  const KEY = 'crn_patients_v1';

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.error('CRN.Store: failed to read localStorage', e);
      return null;
    }
  }

  function save(list) {
    localStorage.setItem(KEY, JSON.stringify(list));
  }

  function init() {
    const existing = load();
    if (!existing || existing.length === 0) {
      save(CRN.SeedData.generate());
    }
  }

  function getAll() {
    return load() || [];
  }

  function getById(id) {
    return getAll().find((p) => p.id === id) || null;
  }

  function add(raw) {
    const list = getAll();
    const patient = CRN.PatientFactory.buildPatient(Object.assign({ source: 'chat_intake' }, raw));
    list.push(patient);
    save(list);
    return patient;
  }

  function resetToSeed() {
    save(CRN.SeedData.generate());
  }

  function listCatchments() {
    return CRN.Catchments;
  }

  return { init, getAll, getById, add, resetToSeed, listCatchments };
})();
