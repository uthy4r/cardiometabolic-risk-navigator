/**
 * Cardiometabolic Risk Navigator — Risk Scoring Engine
 *
 * A transparent, additive point system (structured like FINDRISC / WHO-ISH
 * risk charts) built only from factors that can be collected in a spoken or
 * chat conversation — no lab values required. Every point below is named so
 * a CHW (or an auditor) can see exactly why a patient landed in a tier.
 *
 * Design rule (explicit, per spec): symptom-checklist points are added on
 * top of a "base score" from the objective factors, but symptoms may push a
 * patient's tier up by at most ONE level versus their base-score tier. A
 * patient can never be classified High risk on symptoms alone.
 */
window.CRN = window.CRN || {};

CRN.RiskEngine = (function () {
  const POINTS = {
    age: [
      { max: 34, points: 0, label: 'Age under 35' },
      { max: 44, points: 2, label: 'Age 35–44' },
      { max: 54, points: 4, label: 'Age 45–54' },
      { max: 64, points: 6, label: 'Age 55–64' },
      { max: Infinity, points: 8, label: 'Age 65+' },
    ],
    familyHistory: {
      none: { points: 0, label: 'No family history of diabetes/hypertension' },
      one: { points: 3, label: 'One parent or sibling with diabetes/hypertension' },
      multiple: { points: 5, label: 'Multiple relatives with diabetes/hypertension' },
    },
    bmi: [
      { max: 24.9, points: 0, label: 'BMI in healthy range' },
      { max: 29.9, points: 3, label: 'BMI in overweight range' },
      { max: Infinity, points: 6, label: 'BMI in obese range' },
    ],
    waist: {
      male: [
        { max: 93, points: 0, label: 'Waist circumference normal' },
        { max: 102, points: 3, label: 'Waist circumference raised' },
        { max: Infinity, points: 6, label: 'Waist circumference high' },
      ],
      female: [
        { max: 79, points: 0, label: 'Waist circumference normal' },
        { max: 88, points: 3, label: 'Waist circumference raised' },
        { max: Infinity, points: 6, label: 'Waist circumference high' },
      ],
    },
    activity: {
      regular: { points: 0, label: 'Regular physical activity' },
      occasional: { points: 2, label: 'Occasional physical activity' },
      sedentary: { points: 4, label: 'Sedentary lifestyle' },
    },
    dietFrequency: { rarely: 0, sometimes: 1, often: 2 },
    fruitVeg: { daily: 0, someDays: 1, rarely: 2 },
    priorReadings: {
      none: { points: 0, label: 'No prior BP/glucose readings on record' },
      normal: { points: 0, label: 'Prior readings on record, normal' },
      elevatedBP: { points: 4, label: 'Prior elevated blood pressure on record' },
      elevatedGlucose: { points: 5, label: 'Prior elevated glucose on record' },
      both: { points: 8, label: 'Prior elevated blood pressure and glucose on record' },
    },
    symptoms: {
      polyuria: { points: 2, label: 'Frequent urination / excessive thirst' },
      headaches: { points: 1, label: 'Recurrent headaches' },
      fatigue: { points: 1, label: 'Unusual tiredness / fatigue' },
      blurredVision: { points: 2, label: 'Blurred vision' },
    },
  };

  // Tier bands for the "base score" (objective factors only, max 37) and
  // for the "total score" (base + symptoms, max 43). Same bands, applied
  // twice — see the escalation rule in computeRisk().
  const TIER_BANDS = { lowMax: 11, moderateMax: 22 };
  const TIER_RANK = { Low: 0, Moderate: 1, High: 2 };
  const TIER_NAMES = ['Low', 'Moderate', 'High'];

  function tierFromScore(score) {
    if (score <= TIER_BANDS.lowMax) return 'Low';
    if (score <= TIER_BANDS.moderateMax) return 'Moderate';
    return 'High';
  }

  function getAgeBand(age) {
    return POINTS.age.find((b) => age <= b.max) || POINTS.age[POINTS.age.length - 1];
  }

  function getBmiOrWaistFactor(bmiOrWaist, sex) {
    if (!bmiOrWaist || bmiOrWaist.type === 'unknown' || bmiOrWaist.value == null) {
      return { points: 0, label: 'Body size not measured (flag for CHW measurement)' };
    }
    if (bmiOrWaist.type === 'bmi') {
      const band = POINTS.bmi.find((b) => bmiOrWaist.value <= b.max);
      return { points: band.points, label: `${band.label} (BMI ${bmiOrWaist.value})` };
    }
    if (bmiOrWaist.type === 'waist') {
      const table = POINTS.waist[sex === 'female' ? 'female' : 'male'];
      const band = table.find((b) => bmiOrWaist.value <= b.max);
      return { points: band.points, label: `${band.label} (waist ${bmiOrWaist.value}cm)` };
    }
    return { points: 0, label: 'Body size not measured' };
  }

  // prior_bp_glucose is stored as { bp: 'normal'|'elevated'|'unknown', glucose: 'normal'|'elevated'|'unknown' }
  function derivePriorReadingsKey(prior) {
    if (!prior) return 'none';
    const bpElevated = prior.bp === 'elevated';
    const glucoseElevated = prior.glucose === 'elevated';
    if (bpElevated && glucoseElevated) return 'both';
    if (bpElevated) return 'elevatedBP';
    if (glucoseElevated) return 'elevatedGlucose';
    if (prior.bp === 'normal' || prior.glucose === 'normal') return 'normal';
    return 'none';
  }

  /**
   * @param {object} p - a patient-shaped object (see store.js buildPatient)
   * @returns {{risk_score:number, risk_tier:string, base_score:number,
   *            symptom_score:number, top_factors:string[], all_factors:object[]}}
   */
  function computeRisk(p) {
    const factors = [];

    const ageBand = getAgeBand(p.age);
    factors.push({ points: ageBand.points, label: ageBand.label });

    const fh = POINTS.familyHistory[p.family_history] || POINTS.familyHistory.none;
    factors.push({ points: fh.points, label: fh.label });

    const bw = getBmiOrWaistFactor(p.bmi_or_waist, p.sex);
    factors.push({ points: bw.points, label: bw.label });

    const act = POINTS.activity[p.activity_level] || POINTS.activity.regular;
    factors.push({ points: act.points, label: act.label });

    const diet = p.diet_pattern || {};
    const friedPts = POINTS.dietFrequency[diet.friedFood] || 0;
    const sugaryPts = POINTS.dietFrequency[diet.sugaryDrinks] || 0;
    const fruitVegPts = POINTS.fruitVeg[diet.fruitVeg] || 0;
    if (friedPts > 0) factors.push({ points: friedPts, label: 'Frequent fried/oily food' });
    if (sugaryPts > 0) factors.push({ points: sugaryPts, label: 'Frequent sugary drinks' });
    if (fruitVegPts > 0) factors.push({ points: fruitVegPts, label: 'Low fruit/vegetable intake' });
    const dietPoints = friedPts + sugaryPts + fruitVegPts;

    const priorKey = derivePriorReadingsKey(p.prior_bp_glucose);
    const pr = POINTS.priorReadings[priorKey];
    if (pr.points > 0) factors.push({ points: pr.points, label: pr.label });

    const baseScore = ageBand.points + fh.points + bw.points + act.points + dietPoints + pr.points;

    let symptomScore = 0;
    const symptomFactors = [];
    Object.keys(POINTS.symptoms).forEach((key) => {
      if (p.symptoms && p.symptoms[key]) {
        symptomScore += POINTS.symptoms[key].points;
        symptomFactors.push({ points: POINTS.symptoms[key].points, label: POINTS.symptoms[key].label });
      }
    });

    const totalScore = baseScore + symptomScore;
    const baseTierRank = TIER_RANK[tierFromScore(baseScore)];
    const totalTierRank = TIER_RANK[tierFromScore(totalScore)];
    // Symptoms may escalate at most one tier above the base-factor tier.
    const finalRank = Math.min(baseTierRank + 1, totalTierRank, 2);
    const tier = TIER_NAMES[finalRank];

    const allFactors = factors.concat(symptomFactors).sort((a, b) => b.points - a.points);
    const topFactors = allFactors
      .filter((f) => f.points > 0)
      .slice(0, 3)
      .map((f) => `${f.label} (+${f.points})`);

    return {
      risk_score: totalScore,
      risk_tier: tier,
      base_score: baseScore,
      symptom_score: symptomScore,
      top_factors: topFactors,
      all_factors: allFactors,
    };
  }

  return { POINTS, TIER_BANDS, computeRisk, tierFromScore, derivePriorReadingsKey };
})();
