/**
 * Mock demo patients spanning all three risk tiers and a mix of screening
 * statuses (never / recently screened / overdue), so the dashboard shows
 * the full range of cases on first load — including a High+never-screened
 * "urgent referral" case and a Low+recently-screened "no action" case.
 *
 * All names/contacts/dates are fictional, for demo purposes only.
 */
window.CRN = window.CRN || {};

CRN.SeedData = (function () {
  const U = CRN.Utils;

  const RAW_PATIENTS = [
    // 1. High risk, never screened -> Urgent screening referral
    {
      name: 'Morenike Adisa', age: 67, sex: 'female',
      phone_or_contact_ref: '080-XXX-1042 (mock)',
      family_history: 'multiple',
      bmi_or_waist: { type: 'bmi', value: 32.5 },
      activity_level: 'sedentary',
      diet_pattern: { friedFood: 'often', sugaryDrinks: 'often', fruitVeg: 'rarely' },
      prior_bp_glucose: { bp: 'elevated', glucose: 'elevated' },
      symptoms: { polyuria: true, fatigue: true },
      last_screening_date: null,
      catchment_or_chw_id: 'chw-001',
      consent_flag: true,
    },
    // 2. High risk, screened >12 months ago -> Repeat screening
    {
      name: 'Tunde Owolabi', age: 58, sex: 'male',
      phone_or_contact_ref: '080-XXX-2287 (mock)',
      family_history: 'one',
      bmi_or_waist: { type: 'waist', value: 108 },
      activity_level: 'sedentary',
      diet_pattern: { friedFood: 'sometimes', sugaryDrinks: 'often', fruitVeg: 'someDays' },
      prior_bp_glucose: { bp: 'normal', glucose: 'elevated' },
      symptoms: { headaches: true },
      last_screening_date: U.isoDaysAgo(548), // ~18 months ago
      catchment_or_chw_id: 'chw-002',
      consent_flag: true,
    },
    // 3. High risk, screened recently -> Monitor closely (edge case)
    {
      name: 'Folashade Bello', age: 49, sex: 'female',
      phone_or_contact_ref: '080-XXX-3316 (mock)',
      family_history: 'multiple',
      bmi_or_waist: { type: 'bmi', value: 33.1 },
      activity_level: 'sedentary',
      diet_pattern: { friedFood: 'often', sugaryDrinks: 'often', fruitVeg: 'rarely' },
      prior_bp_glucose: { bp: 'elevated', glucose: 'elevated' },
      symptoms: {},
      last_screening_date: U.isoDaysAgo(120), // ~4 months ago
      catchment_or_chw_id: 'chw-001',
      consent_flag: true,
    },
    // 4. Moderate risk, never screened -> Routine screening within 3 months
    {
      name: 'Chidinma Okafor', age: 38, sex: 'female',
      phone_or_contact_ref: '080-XXX-4471 (mock)',
      family_history: 'one',
      bmi_or_waist: { type: 'bmi', value: 27.4 },
      activity_level: 'occasional',
      diet_pattern: { friedFood: 'sometimes', sugaryDrinks: 'sometimes', fruitVeg: 'someDays' },
      prior_bp_glucose: { bp: 'unknown', glucose: 'unknown' },
      symptoms: {},
      last_screening_date: null,
      catchment_or_chw_id: 'chw-002',
      consent_flag: true,
    },
    // 5. Moderate risk, screened <12 months ago -> No action; re-check in 6 months
    {
      name: 'Ibrahim Suleiman', age: 52, sex: 'male',
      phone_or_contact_ref: '080-XXX-5528 (mock)',
      family_history: 'none',
      bmi_or_waist: { type: 'bmi', value: 26.8 },
      activity_level: 'sedentary',
      diet_pattern: { friedFood: 'rarely', sugaryDrinks: 'sometimes', fruitVeg: 'someDays' },
      prior_bp_glucose: { bp: 'normal', glucose: 'normal' },
      symptoms: {},
      last_screening_date: U.isoDaysAgo(120), // ~4 months ago
      catchment_or_chw_id: 'chw-001',
      consent_flag: true,
    },
    // 6. Moderate risk, screened >12 months ago -> Routine screening within 3 months
    {
      name: 'Grace Adeyemi', age: 61, sex: 'female',
      phone_or_contact_ref: '080-XXX-6602 (mock)',
      family_history: 'one',
      bmi_or_waist: { type: 'bmi', value: 23.9 },
      activity_level: 'occasional',
      diet_pattern: { friedFood: 'sometimes', sugaryDrinks: 'sometimes', fruitVeg: 'someDays' },
      prior_bp_glucose: { bp: 'unknown', glucose: 'unknown' },
      symptoms: {},
      last_screening_date: U.isoDaysAgo(610), // ~20 months ago
      catchment_or_chw_id: 'chw-002',
      consent_flag: true,
    },
    // 7. Low risk, screened recently -> No action; re-check in 12 months
    {
      name: 'Bukola Fagbenro', age: 29, sex: 'female',
      phone_or_contact_ref: '080-XXX-7719 (mock)',
      family_history: 'none',
      bmi_or_waist: { type: 'bmi', value: 22.3 },
      activity_level: 'regular',
      diet_pattern: { friedFood: 'rarely', sugaryDrinks: 'rarely', fruitVeg: 'daily' },
      prior_bp_glucose: { bp: 'normal', glucose: 'normal' },
      symptoms: {},
      last_screening_date: U.isoDaysAgo(90), // ~3 months ago
      catchment_or_chw_id: 'chw-001',
      consent_flag: true,
    },
    // 8. Low risk, never screened -> Routine screening within 12 months
    {
      name: 'Emeka Nwachukwu', age: 41, sex: 'male',
      phone_or_contact_ref: '080-XXX-8845 (mock)',
      family_history: 'none',
      bmi_or_waist: { type: 'bmi', value: 24.1 },
      activity_level: 'regular',
      diet_pattern: { friedFood: 'rarely', sugaryDrinks: 'sometimes', fruitVeg: 'daily' },
      prior_bp_glucose: { bp: 'unknown', glucose: 'unknown' },
      symptoms: {},
      last_screening_date: null,
      catchment_or_chw_id: 'chw-002',
      consent_flag: true,
    },
    // 9. Low risk, screened >12 months ago -> Routine screening within 12 months
    {
      name: 'Rashidat Alabi', age: 47, sex: 'female',
      phone_or_contact_ref: '080-XXX-9903 (mock)',
      family_history: 'one',
      bmi_or_waist: { type: 'bmi', value: 24.6 },
      activity_level: 'occasional',
      diet_pattern: { friedFood: 'rarely', sugaryDrinks: 'rarely', fruitVeg: 'someDays' },
      prior_bp_glucose: { bp: 'unknown', glucose: 'unknown' },
      symptoms: {},
      last_screening_date: U.isoDaysAgo(730), // ~24 months ago
      catchment_or_chw_id: 'chw-001',
      consent_flag: true,
    },
  ];

  function generate() {
    return RAW_PATIENTS.map((raw) => CRN.PatientFactory.buildPatient(Object.assign({ source: 'seed' }, raw)));
  }

  return { generate };
})();
