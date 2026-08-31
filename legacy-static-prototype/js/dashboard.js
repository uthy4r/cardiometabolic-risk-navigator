/**
 * CHW-facing dashboard: summary metrics, filterable ranked worklist, and a
 * per-patient detail view. Designed for a tablet/basic laptop — large tap
 * targets, high contrast, tier colour used consistently everywhere.
 */
window.CRN = window.CRN || {};

CRN.Dashboard = (function () {
  const U = CRN.Utils;
  const TIER_RANK = { High: 0, Moderate: 1, Low: 2 };
  const SCREENED_PERIOD_DAYS = 30; // "screened this period" window for the summary metric

  let filters = { tier: 'All', gapOnly: false, catchment: 'All' };

  function tierBadge(tier) {
    return `<span class="tier-badge tier-badge--${tier.toLowerCase()}">${tier}</span>`;
  }

  function gapBadge(hasGap) {
    return hasGap
      ? '<span class="gap-badge gap-badge--open">Open gap</span>'
      : '<span class="gap-badge gap-badge--closed">No action due</span>';
  }

  function catchmentLabel(id) {
    const c = CRN.Catchments.find((c) => c.id === id);
    return c ? c.label : id;
  }

  function computeSummary(patients) {
    const total = patients.length;
    const highRisk = patients.filter((p) => p.risk_tier === 'High').length;
    const openGaps = patients.filter((p) => p.open_care_gap).length;
    const screenedThisPeriod = patients.filter(
      (p) => p.last_screening_date && U.daysBetween(p.last_screening_date) <= SCREENED_PERIOD_DAYS
    ).length;
    return { total, highRisk, openGaps, screenedThisPeriod };
  }

  function applyFilters(patients) {
    return patients.filter((p) => {
      if (filters.tier !== 'All' && p.risk_tier !== filters.tier) return false;
      if (filters.gapOnly && !p.open_care_gap) return false;
      if (filters.catchment !== 'All' && p.catchment_or_chw_id !== filters.catchment) return false;
      return true;
    });
  }

  function sortPatients(patients) {
    return patients.slice().sort((a, b) => {
      const tierDiff = TIER_RANK[a.risk_tier] - TIER_RANK[b.risk_tier];
      if (tierDiff !== 0) return tierDiff;
      const gapDiff = (b.open_care_gap ? 1 : 0) - (a.open_care_gap ? 1 : 0);
      if (gapDiff !== 0) return gapDiff;
      return b.risk_score - a.risk_score;
    });
  }

  function renderSummary(summary) {
    return `
      <div class="summary-cards">
        <div class="summary-card">
          <div class="summary-card__value">${summary.total}</div>
          <div class="summary-card__label">Total patients</div>
        </div>
        <div class="summary-card summary-card--high">
          <div class="summary-card__value">${summary.highRisk}</div>
          <div class="summary-card__label">High risk</div>
        </div>
        <div class="summary-card summary-card--gap">
          <div class="summary-card__value">${summary.openGaps}</div>
          <div class="summary-card__label">Open care gaps</div>
        </div>
        <div class="summary-card">
          <div class="summary-card__value">${summary.screenedThisPeriod}</div>
          <div class="summary-card__label">Screened last ${SCREENED_PERIOD_DAYS} days</div>
        </div>
      </div>`;
  }

  function renderFilters() {
    const catchmentOptions = CRN.Catchments.map(
      (c) => `<option value="${c.id}" ${filters.catchment === c.id ? 'selected' : ''}>${U.escapeHtml(c.label)}</option>`
    ).join('');

    return `
      <div class="filter-bar">
        <label class="filter-group">
          <span>Risk tier</span>
          <select id="filter-tier">
            ${['All', 'High', 'Moderate', 'Low']
              .map((t) => `<option value="${t}" ${filters.tier === t ? 'selected' : ''}>${t}</option>`)
              .join('')}
          </select>
        </label>
        <label class="filter-group">
          <span>Catchment / CHW</span>
          <select id="filter-catchment">
            <option value="All" ${filters.catchment === 'All' ? 'selected' : ''}>All catchments</option>
            ${catchmentOptions}
          </select>
        </label>
        <label class="filter-group filter-group--checkbox">
          <input type="checkbox" id="filter-gap" ${filters.gapOnly ? 'checked' : ''} />
          <span>Open care gaps only</span>
        </label>
      </div>`;
  }

  function renderRow(p) {
    const rationale = p.top_factors && p.top_factors.length ? p.top_factors[0] : 'No elevated factors identified';
    return `
      <li class="patient-row patient-row--${p.risk_tier.toLowerCase()}" data-id="${p.id}" tabindex="0" role="button">
        <div class="patient-row__main">
          <div class="patient-row__name">${U.escapeHtml(p.name)}</div>
          <div class="patient-row__meta">${p.age} yrs · ${p.sex === 'female' ? 'Female' : 'Male'} · ${U.escapeHtml(catchmentLabel(p.catchment_or_chw_id))}</div>
        </div>
        <div class="patient-row__tier">${tierBadge(p.risk_tier)}</div>
        <div class="patient-row__rationale">${U.escapeHtml(rationale)}</div>
        <div class="patient-row__gap">
          ${gapBadge(p.open_care_gap)}
          <div class="patient-row__action">${U.escapeHtml(p.recommended_action)}</div>
        </div>
      </li>`;
  }

  function renderList(patients) {
    if (patients.length === 0) {
      return '<p class="empty-state">No patients match the current filters.</p>';
    }
    return `<ul class="patient-list">${patients.map(renderRow).join('')}</ul>`;
  }

  function render() {
    const container = document.getElementById('view-dashboard');
    const all = CRN.Store.getAll();
    const summary = computeSummary(all);
    const filtered = sortPatients(applyFilters(all));

    container.innerHTML = `
      <h2 class="view-title">CHW Worklist</h2>
      ${renderSummary(summary)}
      ${renderFilters()}
      <div class="patient-list-header">
        <span>Patient</span><span>Risk tier</span><span>Rationale</span><span>Care gap / action</span>
      </div>
      ${renderList(filtered)}
    `;

    document.getElementById('filter-tier').addEventListener('change', (e) => {
      filters.tier = e.target.value;
      render();
    });
    document.getElementById('filter-catchment').addEventListener('change', (e) => {
      filters.catchment = e.target.value;
      render();
    });
    document.getElementById('filter-gap').addEventListener('change', (e) => {
      filters.gapOnly = e.target.checked;
      render();
    });
    container.querySelectorAll('.patient-row').forEach((row) => {
      const open = () => openDetail(row.getAttribute('data-id'));
      row.addEventListener('click', open);
      row.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' || e.key === ' ') open();
      });
    });
  }

  function renderFactorList(patient) {
    if (!patient.all_factors || !patient.all_factors.length) {
      return '<p class="empty-state">No contributing factors recorded.</p>';
    }
    return `<ul class="factor-list">
      ${patient.all_factors
        .filter((f) => f.points > 0)
        .map((f) => `<li><span>${U.escapeHtml(f.label)}</span><span class="factor-points">+${f.points}</span></li>`)
        .join('')}
    </ul>`;
  }

  function bmiOrWaistText(bw) {
    if (!bw || bw.type === 'unknown') return 'Not measured';
    if (bw.type === 'bmi') return `BMI ${bw.value}`;
    return `Waist circumference ${bw.value} cm`;
  }

  function priorReadingsText(prior) {
    if (!prior) return 'No prior readings on record';
    const parts = [];
    parts.push(`BP: ${prior.bp === 'unknown' ? 'not on record' : prior.bp}`);
    parts.push(`Glucose: ${prior.glucose === 'unknown' ? 'not on record' : prior.glucose}`);
    return parts.join(' · ');
  }

  function symptomsText(symptoms) {
    if (!symptoms) return 'None reported';
    const labels = {
      polyuria: 'Frequent urination/thirst',
      headaches: 'Headaches',
      fatigue: 'Fatigue',
      blurredVision: 'Blurred vision',
    };
    const present = Object.keys(labels).filter((k) => symptoms[k]);
    return present.length ? present.map((k) => labels[k]).join(', ') : 'None reported';
  }

  function openDetail(id) {
    const p = CRN.Store.getById(id);
    if (!p) return;
    const panel = document.getElementById('patient-detail-panel');
    panel.innerHTML = `
      <div class="detail-header">
        <div>
          <h2>${U.escapeHtml(p.name)}</h2>
          <div class="detail-header__meta">${p.age} yrs · ${p.sex === 'female' ? 'Female' : 'Male'} · ${U.escapeHtml(catchmentLabel(p.catchment_or_chw_id))}</div>
        </div>
        <button class="btn btn--ghost" id="detail-close-btn" type="button">Close ✕</button>
      </div>

      <div class="detail-tier tier-block--${p.risk_tier.toLowerCase()}">
        ${tierBadge(p.risk_tier)}
        <span class="detail-tier__score">Risk score: ${p.risk_score} pts</span>
      </div>

      <section class="detail-section">
        <h3>Recommended action</h3>
        <p class="recommended-action">${U.escapeHtml(p.recommended_action)}</p>
        <p class="muted">Based on <strong>${p.risk_tier}</strong> risk tier and screening status
          <strong>${U.escapeHtml(p.screening_status)}</strong>
          (last screened: ${p.last_screening_date ? U.formatDate(p.last_screening_date) : 'never'}).</p>
        ${gapBadge(p.open_care_gap)}
      </section>

      <section class="detail-section">
        <h3>Contributing factors</h3>
        ${renderFactorList(p)}
      </section>

      <section class="detail-section detail-grid">
        <div><h4>Family history</h4><p>${U.escapeHtml(p.family_history)}</p></div>
        <div><h4>Body size</h4><p>${U.escapeHtml(bmiOrWaistText(p.bmi_or_waist))}</p></div>
        <div><h4>Activity level</h4><p>${U.escapeHtml(p.activity_level)}</p></div>
        <div><h4>Diet pattern</h4><p>Fried food: ${U.escapeHtml(p.diet_pattern.friedFood)} · Sugary drinks: ${U.escapeHtml(p.diet_pattern.sugaryDrinks)} · Fruit/veg: ${U.escapeHtml(p.diet_pattern.fruitVeg)}</p></div>
        <div><h4>Prior BP/glucose readings</h4><p>${priorReadingsText(p.prior_bp_glucose)}</p></div>
        <div><h4>Symptoms reported</h4><p>${symptomsText(p.symptoms)}</p></div>
      </section>

      <section class="detail-section detail-grid">
        <div><h4>Contact reference (mock)</h4><p>${U.escapeHtml(p.phone_or_contact_ref)}</p></div>
        <div><h4>Consent on file</h4><p>${p.consent_flag ? 'Yes (simulated)' : 'Not recorded'}</p></div>
        <div><h4>Record source</h4><p>${p.source === 'chat_intake' ? 'Chat intake' : 'Seed demo data'}</p></div>
        <div><h4>Barrier-aware action layer</h4><p class="muted">Not implemented in this prototype — planned enhancement.</p></div>
      </section>
    `;

    document.getElementById('detail-close-btn').addEventListener('click', closeDetail);
    document.getElementById('patient-detail-overlay').hidden = false;
  }

  function closeDetail() {
    document.getElementById('patient-detail-overlay').hidden = true;
  }

  return { render, openDetail, closeDetail };
})();
