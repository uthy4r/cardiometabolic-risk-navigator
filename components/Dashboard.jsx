'use client';

import { useCallback, useEffect, useState } from 'react';
import PatientDetailModal from '@/components/PatientDetailModal';

const SCREENED_PERIOD_DAYS = 30;

function tierBadge(tier) {
  return <span className={`tier-badge tier-badge--${tier.toLowerCase()}`}>{tier}</span>;
}

function gapBadge(hasGap) {
  return hasGap ? (
    <span className="gap-badge gap-badge--open">Open gap</span>
  ) : (
    <span className="gap-badge gap-badge--closed">No action due</span>
  );
}

export default function Dashboard({ onDataChanged }) {
  const [filters, setFilters] = useState({ tier: 'All', gapOnly: false, catchment: 'All' });
  const [summary, setSummary] = useState({ total: 0, highRisk: 0, openGaps: 0, screenedThisPeriod: 0 });
  const [patients, setPatients] = useState([]);
  const [catchments, setCatchments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('tier', filters.tier);
      params.set('gap', String(filters.gapOnly));
      params.set('catchment', filters.catchment);
      const res = await fetch(`/api/patients?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load patients');
      const data = await res.json();
      setSummary(data.summary);
      setPatients(data.patients);
      setCatchments(data.catchments);
    } catch (e) {
      setError('Could not load patients from the database. Is POSTGRES_URL configured?');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  function catchmentLabel(id) {
    const c = catchments.find((c) => c.id === id);
    return c ? c.label : id;
  }

  function handleMarkScreened() {
    fetchPatients();
    if (onDataChanged) onDataChanged();
  }

  return (
    <>
      <h2 className="view-title">CHW Worklist</h2>

      <div className="summary-cards">
        <div className="summary-card">
          <div className="summary-card__value">{summary.total}</div>
          <div className="summary-card__label">Total patients</div>
        </div>
        <div className="summary-card summary-card--high">
          <div className="summary-card__value">{summary.highRisk}</div>
          <div className="summary-card__label">High risk</div>
        </div>
        <div className="summary-card summary-card--gap">
          <div className="summary-card__value">{summary.openGaps}</div>
          <div className="summary-card__label">Open care gaps</div>
        </div>
        <div className="summary-card">
          <div className="summary-card__value">{summary.screenedThisPeriod}</div>
          <div className="summary-card__label">Screened last {SCREENED_PERIOD_DAYS} days</div>
        </div>
      </div>

      <div className="filter-bar">
        <label className="filter-group">
          <span>Risk tier</span>
          <select value={filters.tier} onChange={(e) => setFilters((f) => ({ ...f, tier: e.target.value }))}>
            {['All', 'High', 'Moderate', 'Low'].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="filter-group">
          <span>Catchment / CHW</span>
          <select
            value={filters.catchment}
            onChange={(e) => setFilters((f) => ({ ...f, catchment: e.target.value }))}
          >
            <option value="All">All catchments</option>
            {catchments.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="filter-group filter-group--checkbox">
          <input
            type="checkbox"
            checked={filters.gapOnly}
            onChange={(e) => setFilters((f) => ({ ...f, gapOnly: e.target.checked }))}
          />
          <span>Open care gaps only</span>
        </label>
      </div>

      {error && <p className="error-state">{error}</p>}

      {!error && (
        <>
          <div className="patient-list-header">
            <span>Patient</span>
            <span>Risk tier</span>
            <span>Rationale</span>
            <span>Care gap / action</span>
          </div>

          {loading ? (
            <p className="loading-state">Loading patients…</p>
          ) : patients.length === 0 ? (
            <p className="empty-state">No patients match the current filters.</p>
          ) : (
            <ul className="patient-list">
              {patients.map((p) => {
                const rationale = p.top_factors && p.top_factors.length ? p.top_factors[0] : 'No elevated factors identified';
                return (
                  <li
                    key={p.id}
                    className={`patient-row patient-row--${p.risk_tier.toLowerCase()}`}
                    tabIndex={0}
                    role="button"
                    onClick={() => setSelectedId(p.id)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedId(p.id);
                    }}
                  >
                    <div className="patient-row__main">
                      <div className="patient-row__name">{p.name}</div>
                      <div className="patient-row__meta">
                        {p.age} yrs · {p.sex === 'female' ? 'Female' : 'Male'} · {catchmentLabel(p.catchment_or_chw_id)}
                      </div>
                    </div>
                    <div className="patient-row__tier">{tierBadge(p.risk_tier)}</div>
                    <div className="patient-row__rationale">{rationale}</div>
                    <div className="patient-row__gap">
                      {gapBadge(p.open_care_gap)}
                      <div className="patient-row__action">{p.recommended_action}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {selectedId && (
        <PatientDetailModal
          patientId={selectedId}
          catchments={catchments}
          onClose={() => setSelectedId(null)}
          onMarkScreened={handleMarkScreened}
        />
      )}
    </>
  );
}
