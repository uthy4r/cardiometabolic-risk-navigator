/**
 * Builds a full patient record (data model per spec section 5) from a raw
 * intake object, by running it through the risk engine and care-gap logic.
 * Shared by seed data generation and the chat intake so both paths are
 * always scored identically.
 */
window.CRN = window.CRN || {};

// Demo catchments/CHWs — the schema is CHW/catchment-scoped even though
// this prototype's dashboard only needs to show one CHW's worklist at a time.
CRN.Catchments = [
  { id: 'chw-001', label: 'CHW Adeola Fashola — Iseyin Ward 3' },
  { id: 'chw-002', label: 'CHW Bashir Lawal — Ogbomoso North' },
];

CRN.PatientFactory = (function () {
  function buildPatient(raw) {
    const risk = CRN.RiskEngine.computeRisk(raw);
    const screeningStatus = CRN.CareGap.getScreeningStatus(raw.last_screening_date);
    const gap = CRN.CareGap.computeCareGap(risk.risk_tier, screeningStatus);
    const now = new Date().toISOString();

    return {
      id: raw.id || CRN.Utils.genId('p'),
      name: raw.name,
      age: raw.age,
      sex: raw.sex,
      phone_or_contact_ref: raw.phone_or_contact_ref || 'not provided (mock)',
      family_history: raw.family_history,
      bmi_or_waist: raw.bmi_or_waist,
      activity_level: raw.activity_level,
      diet_pattern: raw.diet_pattern,
      prior_bp_glucose: raw.prior_bp_glucose,
      symptoms: raw.symptoms || {},
      risk_score: risk.risk_score,
      risk_tier: risk.risk_tier,
      top_factors: risk.top_factors,
      all_factors: risk.all_factors,
      last_screening_date: raw.last_screening_date || null,
      screening_status: gap.screening_status,
      recommended_action: gap.recommended_action,
      open_care_gap: gap.open_care_gap,
      catchment_or_chw_id: raw.catchment_or_chw_id || CRN.Catchments[0].id,
      consent_flag: !!raw.consent_flag,
      // Stub only — the patient-reported-barrier-aware action layer is a
      // later enhancement and explicitly out of scope for this prototype.
      barrier_flags: raw.barrier_flags || null,
      source: raw.source || 'seed',
      created_at: raw.created_at || now,
      updated_at: now,
    };
  }

  return { buildPatient };
})();
