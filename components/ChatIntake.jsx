'use client';

import { useRef, useState } from 'react';
import { CATCHMENTS } from '@/lib/catchments';
import { isoDaysAgo } from '@/lib/utils';

const INTRO_TEXT =
  "Hi! I'm the SRHIN health check-in assistant. I'll ask a few quick questions to understand your health risk — it only takes a couple of minutes. Nothing here is a diagnosis, and your answers stay with your local health worker.";

function emptyAnswers() {
  return { diet_pattern: {}, prior_bp_glucose: {}, symptoms: {} };
}

function botTextForStep(id, a) {
  switch (id) {
    case 'name':
      return "First, what's your name?";
    case 'age':
      return `Thanks, ${a.name}. How old are you?`;
    case 'sex':
      return 'And are you male or female?';
    case 'contact':
      return "What phone number (or contact reference) can your health worker use to reach you? This is just a demo — no real number is needed.";
    case 'catchment':
      return 'Which catchment area / community health worker are you registered with?';
    case 'family_history':
      return 'Does anyone in your close family — parents, siblings — have diabetes or high blood pressure?';
    case 'body_choice':
      return 'Next, body size. Do you know your weight and height, or your waist size?';
    case 'body_bmi_weight':
      return 'What is your weight in kilograms (kg)?';
    case 'body_bmi_height':
      return 'And your height in centimetres (cm)?';
    case 'body_waist':
      return 'What is your waist size in centimetres, measured around your belly button?';
    case 'activity':
      return 'How much physical activity do you usually get?';
    case 'diet_fried':
      return 'How often do you eat fried or oily food?';
    case 'diet_sugary':
      return 'How often do you drink sugary drinks (soft drinks, sweetened juice, etc.)?';
    case 'diet_fruitveg':
      return 'How often do you eat fruit or vegetables?';
    case 'prior_readings':
      return 'Have you ever had your blood pressure or blood sugar checked before?';
    case 'symptoms':
      return 'Are you currently experiencing any of these? (choose any that apply)';
    case 'screening_history':
      return 'Last question about your history — when were you last screened for blood pressure or diabetes at a clinic?';
    case 'screening_date':
      return "Do you know the approximate date? (You can skip this and we'll use your answer above.)";
    case 'consent':
      return 'Last thing: is it okay for your local health worker to keep this information on file to follow up with you? (This is a demo — no real record is created.)';
    case 'declined':
      return "No problem — we won't save this information. You can restart anytime if you change your mind.";
    default:
      return null;
  }
}

function ChoiceGroup({ options, onPick, disabled }) {
  return (
    <div className="chat-choice-group">
      {options.map((opt) => (
        <button
          key={String(opt.value)}
          type="button"
          className="btn btn--choice"
          disabled={disabled}
          onClick={() => onPick(opt.value, opt.label)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function MultiChoiceGroup({ options, onSubmit, disabled }) {
  const [checked, setChecked] = useState(() => new Set());

  function toggle(value) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  }

  return (
    <div className="chat-choice-group chat-choice-group--multi">
      {options.map((opt) => (
        <label key={opt.value} className="chat-checkbox">
          <input type="checkbox" checked={checked.has(opt.value)} onChange={() => toggle(opt.value)} disabled={disabled} />
          {' ' + opt.label}
        </label>
      ))}
      <button
        type="button"
        className="btn btn--primary chat-choice-group__submit"
        disabled={disabled}
        onClick={() => {
          const values = Array.from(checked);
          const labels = options.filter((o) => checked.has(o.value)).map((o) => o.label);
          onSubmit(values, labels.length ? labels.join(', ') : 'None of these');
        }}
      >
        Continue
      </button>
    </div>
  );
}

function TextForm({ type = 'text', placeholder = '', min, max, validate, skippable = false, onSubmit, disabled }) {
  const [value, setValue] = useState('');
  const [err, setErr] = useState(null);

  function submit(e) {
    e.preventDefault();
    const raw = value.trim();
    if (!raw && skippable) {
      onSubmit(null, '(skipped)');
      return;
    }
    if (validate) {
      const message = validate(raw);
      if (message) {
        setErr(message);
        return;
      }
    }
    onSubmit(raw, raw);
  }

  return (
    <form className="chat-input-form" onSubmit={submit}>
      <input
        type={type}
        placeholder={placeholder}
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) => setValue(e.target.value)}
        autoFocus
      />
      <button type="submit" className="btn btn--primary" disabled={disabled}>
        Send
      </button>
      {skippable && (
        <button type="button" className="btn btn--ghost" disabled={disabled} onClick={() => onSubmit(null, '(skipped)')}>
          Skip
        </button>
      )}
      {err && <div className="chat-input-error">{err}</div>}
    </form>
  );
}

export default function ChatIntake({ onPatientCreated, onViewDashboard }) {
  const answersRef = useRef(emptyAnswers());
  const [messages, setMessages] = useState([
    { who: 'bot', text: INTRO_TEXT },
    { who: 'bot', text: botTextForStep('name', {}) },
  ]);
  const [stepId, setStepId] = useState('name');
  const [savedPatient, setSavedPatient] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  function advance(nextStepId, patch, userLabel) {
    Object.assign(answersRef.current, patch);
    const botText = botTextForStep(nextStepId, answersRef.current);
    setMessages((m) => [...m, { who: 'user', text: userLabel }, ...(botText ? [{ who: 'bot', text: botText }] : [])]);
    setStepId(nextStepId);
  }

  function restart() {
    answersRef.current = emptyAnswers();
    setSavedPatient(null);
    setSubmitError(null);
    setMessages([
      { who: 'bot', text: INTRO_TEXT },
      { who: 'bot', text: botTextForStep('name', {}) },
    ]);
    setStepId('name');
  }

  async function finishIntake(consentLabel) {
    answersRef.current.consent_flag = true;
    setMessages((m) => [...m, { who: 'user', text: consentLabel }]);
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(answersRef.current),
      });
      if (!res.ok) throw new Error('Intake failed');
      const patient = await res.json();
      setSavedPatient(patient);
      setStepId('result');
      onPatientCreated();
    } catch (e) {
      setSubmitError('Something went wrong saving this — please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function renderInput() {
    if (submitting) return null;

    switch (stepId) {
      case 'name':
        return (
          <TextForm
            placeholder="e.g. Amina Yusuf"
            onSubmit={(val, label) => advance('age', { name: val }, label)}
          />
        );
      case 'age':
        return (
          <TextForm
            type="number"
            placeholder="Age in years"
            min={1}
            max={120}
            validate={(v) => (!/^\d+$/.test(v) || +v < 1 || +v > 120 ? 'Please enter a valid age (1–120).' : null)}
            onSubmit={(val, label) => advance('sex', { age: parseInt(val, 10) }, label)}
          />
        );
      case 'sex':
        return (
          <ChoiceGroup
            options={[
              { label: 'Male', value: 'male' },
              { label: 'Female', value: 'female' },
            ]}
            onPick={(v, label) => advance('contact', { sex: v }, label)}
          />
        );
      case 'contact':
        return (
          <TextForm
            placeholder="e.g. 080-XXX-1234"
            skippable
            onSubmit={(val, label) => advance('catchment', { phone_or_contact_ref: val || 'not provided (mock)' }, label)}
          />
        );
      case 'catchment':
        return (
          <ChoiceGroup
            options={CATCHMENTS.map((c) => ({ label: c.label, value: c.id }))}
            onPick={(v, label) => advance('family_history', { catchment_or_chw_id: v }, label)}
          />
        );
      case 'family_history':
        return (
          <ChoiceGroup
            options={[
              { label: 'No one that I know of', value: 'none' },
              { label: 'One parent or sibling', value: 'one' },
              { label: 'More than one relative', value: 'multiple' },
            ]}
            onPick={(v, label) => advance('body_choice', { family_history: v }, label)}
          />
        );
      case 'body_choice':
        return (
          <ChoiceGroup
            options={[
              { label: 'I know my weight & height', value: 'bmi' },
              { label: 'I know my waist size (cm)', value: 'waist' },
              { label: "I'm not sure / skip this", value: 'skip' },
            ]}
            onPick={(v, label) => {
              if (v === 'bmi') advance('body_bmi_weight', {}, label);
              else if (v === 'waist') advance('body_waist', {}, label);
              else advance('activity', { bmi_or_waist: { type: 'unknown', value: null } }, label);
            }}
          />
        );
      case 'body_bmi_weight':
        return (
          <TextForm
            type="number"
            placeholder="e.g. 70"
            validate={(v) => (!v || +v <= 0 || +v > 300 ? 'Please enter a weight in kg.' : null)}
            onSubmit={(val, label) => advance('body_bmi_height', { _weightKg: parseFloat(val) }, label)}
          />
        );
      case 'body_bmi_height':
        return (
          <TextForm
            type="number"
            placeholder="e.g. 165"
            validate={(v) => (!v || +v <= 0 || +v > 250 ? 'Please enter a height in cm.' : null)}
            onSubmit={(val, label) => {
              const heightM = parseFloat(val) / 100;
              const bmi = answersRef.current._weightKg / (heightM * heightM);
              advance('activity', { bmi_or_waist: { type: 'bmi', value: Math.round(bmi * 10) / 10 } }, label);
            }}
          />
        );
      case 'body_waist':
        return (
          <TextForm
            type="number"
            placeholder="e.g. 90"
            validate={(v) => (!v || +v <= 0 || +v > 250 ? 'Please enter a waist size in cm.' : null)}
            onSubmit={(val, label) => advance('activity', { bmi_or_waist: { type: 'waist', value: parseFloat(val) } }, label)}
          />
        );
      case 'activity':
        return (
          <ChoiceGroup
            options={[
              { label: 'Regular — most days of the week', value: 'regular' },
              { label: 'Occasional — a few times a week', value: 'occasional' },
              { label: 'Rarely / mostly sitting (sedentary)', value: 'sedentary' },
            ]}
            onPick={(v, label) => advance('diet_fried', { activity_level: v }, label)}
          />
        );
      case 'diet_fried':
        return (
          <ChoiceGroup
            options={[
              { label: 'Rarely', value: 'rarely' },
              { label: 'Sometimes', value: 'sometimes' },
              { label: 'Often', value: 'often' },
            ]}
            onPick={(v, label) =>
              advance('diet_sugary', { diet_pattern: { ...answersRef.current.diet_pattern, friedFood: v } }, label)
            }
          />
        );
      case 'diet_sugary':
        return (
          <ChoiceGroup
            options={[
              { label: 'Rarely', value: 'rarely' },
              { label: 'Sometimes', value: 'sometimes' },
              { label: 'Often', value: 'often' },
            ]}
            onPick={(v, label) =>
              advance('diet_fruitveg', { diet_pattern: { ...answersRef.current.diet_pattern, sugaryDrinks: v } }, label)
            }
          />
        );
      case 'diet_fruitveg':
        return (
          <ChoiceGroup
            options={[
              { label: 'Most days', value: 'daily' },
              { label: 'Some days', value: 'someDays' },
              { label: 'Rarely', value: 'rarely' },
            ]}
            onPick={(v, label) =>
              advance('prior_readings', { diet_pattern: { ...answersRef.current.diet_pattern, fruitVeg: v } }, label)
            }
          />
        );
      case 'prior_readings': {
        const map = {
          none: { bp: 'unknown', glucose: 'unknown' },
          normal: { bp: 'normal', glucose: 'normal' },
          elevatedBP: { bp: 'elevated', glucose: 'unknown' },
          elevatedGlucose: { bp: 'unknown', glucose: 'elevated' },
          both: { bp: 'elevated', glucose: 'elevated' },
        };
        return (
          <ChoiceGroup
            options={[
              { label: 'Never checked', value: 'none' },
              { label: 'Checked — results were normal', value: 'normal' },
              { label: 'Checked — blood pressure was high', value: 'elevatedBP' },
              { label: 'Checked — blood sugar was high', value: 'elevatedGlucose' },
              { label: 'Checked — both were high', value: 'both' },
            ]}
            onPick={(v, label) => advance('symptoms', { prior_bp_glucose: map[v] }, label)}
          />
        );
      }
      case 'symptoms':
        return (
          <MultiChoiceGroup
            options={[
              { label: 'Frequent urination or excessive thirst', value: 'polyuria' },
              { label: 'Headaches', value: 'headaches' },
              { label: 'Unusual tiredness', value: 'fatigue' },
              { label: 'Blurred vision', value: 'blurredVision' },
            ]}
            onSubmit={(values, label) => {
              const symptoms = {};
              values.forEach((v) => (symptoms[v] = true));
              advance('screening_history', { symptoms }, label);
            }}
          />
        );
      case 'screening_history':
        return (
          <ChoiceGroup
            options={[
              { label: 'Never been screened', value: 'never' },
              { label: 'Within the last year', value: 'recent' },
              { label: 'More than a year ago', value: 'overdue' },
            ]}
            onPick={(v, label) => {
              if (v === 'never') advance('consent', { last_screening_date: null }, label);
              else {
                answersRef.current._screeningChoice = v;
                advance('screening_date', {}, label);
              }
            }}
          />
        );
      case 'screening_date':
        return (
          <TextForm
            type="date"
            skippable
            onSubmit={(val, label) => {
              const date =
                val ||
                (answersRef.current._screeningChoice === 'recent' ? isoDaysAgo(180) : isoDaysAgo(548));
              advance('consent', { last_screening_date: date }, label);
            }}
          />
        );
      case 'consent':
        return (
          <ChoiceGroup
            disabled={submitting}
            options={[
              { label: 'Yes', value: true },
              { label: 'No', value: false },
            ]}
            onPick={(v, label) => {
              if (v) finishIntake(label);
              else advance('declined', { consent_flag: false }, label);
            }}
          />
        );
      case 'declined':
        return (
          <button type="button" className="btn btn--primary" onClick={restart}>
            Start over
          </button>
        );
      default:
        return null;
    }
  }

  return (
    <>
      <h2 className="view-title">Patient Chat Intake</h2>
      <p className="view-subtitle">
        Simulates a WhatsApp-style conversation. Answers are sent to the API, scored server-side, and saved to
        Postgres — the same data the CHW dashboard reads from.
      </p>
      <div className="chat-window">
        <div className="chat-log">
          {messages.map((m, i) => (
            <div key={i} className={`chat-bubble chat-bubble--${m.who}`}>
              {m.text}
            </div>
          ))}
          {submitting && <div className="chat-bubble chat-bubble--bot">Saving your answers…</div>}
          {submitError && <div className="chat-bubble chat-bubble--bot">{submitError}</div>}
        </div>

        {savedPatient ? (
          <div className="chat-result">
            <div className={`chat-result-card tier-block--${savedPatient.risk_tier.toLowerCase()}`}>
              <div className="chat-result-card__tier">
                <span className={`tier-badge tier-badge--${savedPatient.risk_tier.toLowerCase()}`}>
                  {savedPatient.risk_tier} risk
                </span>
                <span>{savedPatient.risk_score} pts</span>
              </div>
              <p>
                <strong>Top contributing factors:</strong>{' '}
                {savedPatient.top_factors && savedPatient.top_factors.length
                  ? savedPatient.top_factors.join('; ')
                  : 'None significant'}
              </p>
              <p>
                <strong>Screening status:</strong> {savedPatient.screening_status}
              </p>
              <p>
                <strong>Recommended action:</strong> {savedPatient.recommended_action}
              </p>
            </div>
            <div className="chat-result-actions">
              <button className="btn btn--primary" type="button" onClick={restart}>
                Add another patient
              </button>
              <button className="btn btn--ghost" type="button" onClick={onViewDashboard}>
                View on CHW dashboard
              </button>
            </div>
          </div>
        ) : (
          <div className="chat-input-area">{renderInput()}</div>
        )}
      </div>
    </>
  );
}
