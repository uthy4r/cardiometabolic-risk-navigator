'use client';

import { useEffect, useState } from 'react';
import { formatDate, todayISO } from '@/lib/utils';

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

function bmiOrWaistText(bw) {
  if (!bw || bw.type === 'unknown') return 'Not measured';
  if (bw.type === 'bmi') return `BMI ${bw.value}`;
  return `Waist circumference ${bw.value} cm`;
}

function priorReadingsText(prior) {
  if (!prior) return 'No prior readings on record';
  return `BP: ${prior.bp === 'unknown' ? 'not on record' : prior.bp} · Glucose: ${
    prior.glucose === 'unknown' ? 'not on record' : prior.glucose
  }`;
}

const SYMPTOM_LABELS = {
  polyuria: 'Frequent urination/thirst',
  headaches: 'Headaches',
  fatigue: 'Fatigue',
  blurredVision: 'Blurred vision',
};

function symptomsText(symptoms) {
  if (!symptoms) return 'None reported';
  const present = Object.keys(SYMPTOM_LABELS).filter((k) => symptoms[k]);
  return present.length ? present.map((k) => SYMPTOM_LABELS[k]).join(', ') : 'None reported';
}

export default function PatientDetailModal({ patientId, catchments, onClose, onMarkScreened }) {
  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [marking, setMarking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/patients/${patientId}`)
      .then((res) => {
        if (!res.ok) throw new Error('not found');
        return res.json();
      })
      .then((data) => {
        if (!cancelled) setPatient(data);
      })
      .catch(() => {
        if (!cancelled) setError('Could not load this patient.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [patientId]);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  async function handleMarkScreened() {
    setMarking(true);
    try {
      const res = await fetch(`/api/patients/${patientId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ last_screening_date: todayISO() }),
      });
      if (!res.ok) throw new Error('failed');
      const updated = await res.json();
      setPatient(updated);
      onMarkScreened();
    } catch (e) {
      window.alert('Could not update this patient. Please try again.');
    } finally {
      setMarking(false);
    }
  }

  function catchmentLabel(id) {
    const c = (catchments || []).find((c) => c.id === id);
    return c ? c.label : id;
  }

  return (
    <div
      className="overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="overlay__panel">
        {loading && <p className="loading-state">Loading patient…</p>}
        {error && <p className="error-state">{error}</p>}
        {patient && (
          <>
            <div className="detail-header">
              <div>
                <h2>{patient.name}</h2>
                <div className="detail-header__meta">
                  {patient.age} yrs · {patient.sex === 'female' ? 'Female' : 'Male'} ·{' '}
                  {catchmentLabel(patient.catchment_or_chw_id)}
                </div>
              </div>
              <button className="btn btn--ghost" type="button" onClick={onClose}>
                Close ✕
              </button>
            </div>

            <div className={`detail-tier tier-block--${patient.risk_tier.toLowerCase()}`}>
              {tierBadge(patient.risk_tier)}
              <span className="detail-tier__score">Risk score: {patient.risk_score} pts</span>
            </div>

            <section className="detail-section">
              <h3>Recommended action</h3>
              <p className="recommended-action">{patient.recommended_action}</p>
              <p className="muted">
                Based on <strong>{patient.risk_tier}</strong> risk tier and screening status{' '}
                <strong>{patient.screening_status}</strong> (last screened:{' '}
                {patient.last_screening_date ? formatDate(patient.last_screening_date) : 'never'}).
              </p>
              <div className="detail-actions">
                {gapBadge(patient.open_care_gap)}
                <button className="btn btn--primary btn--small" type="button" onClick={handleMarkScreened} disabled={marking}>
                  {marking ? 'Saving…' : 'Mark as screened today'}
                </button>
              </div>
            </section>

            <section className="detail-section">
              <h3>Contributing factors</h3>
              {patient.all_factors && patient.all_factors.filter((f) => f.points > 0).length ? (
                <ul className="factor-list">
                  {patient.all_factors
                    .filter((f) => f.points > 0)
                    .map((f, i) => (
                      <li key={i}>
                        <span>{f.label}</span>
                        <span className="factor-points">+{f.points}</span>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="empty-state">No contributing factors recorded.</p>
              )}
            </section>

            <section className="detail-section detail-grid">
              <div>
                <h4>Family history</h4>
                <p>{patient.family_history}</p>
              </div>
              <div>
                <h4>Body size</h4>
                <p>{bmiOrWaistText(patient.bmi_or_waist)}</p>
              </div>
              <div>
                <h4>Activity level</h4>
                <p>{patient.activity_level}</p>
              </div>
              <div>
                <h4>Diet pattern</h4>
                <p>
                  Fried food: {patient.diet_pattern?.friedFood} · Sugary drinks: {patient.diet_pattern?.sugaryDrinks} ·
                  Fruit/veg: {patient.diet_pattern?.fruitVeg}
                </p>
              </div>
              <div>
                <h4>Prior BP/glucose readings</h4>
                <p>{priorReadingsText(patient.prior_bp_glucose)}</p>
              </div>
              <div>
                <h4>Symptoms reported</h4>
                <p>{symptomsText(patient.symptoms)}</p>
              </div>
            </section>

            <section className="detail-section detail-grid">
              <div>
                <h4>Contact reference (mock)</h4>
                <p>{patient.phone_or_contact_ref}</p>
              </div>
              <div>
                <h4>Consent on file</h4>
                <p>{patient.consent_flag ? 'Yes (simulated)' : 'Not recorded'}</p>
              </div>
              <div>
                <h4>Record source</h4>
                <p>{patient.source === 'chat_intake' ? 'Chat intake' : 'Seed demo data'}</p>
              </div>
              <div>
                <h4>Barrier-aware action layer</h4>
                <p className="muted">Not implemented in this prototype — planned enhancement.</p>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
