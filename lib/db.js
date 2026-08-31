/**
 * Postgres persistence layer, using @vercel/postgres (reads POSTGRES_URL
 * from the environment automatically). All patient reads/writes for the
 * API routes go through this module.
 */
import { sql } from '@vercel/postgres';
import { buildPatient } from './patientFactory.js';
import { RAW_SEED_PATIENTS } from './seedData.js';

export async function ensureSchema() {
  await sql`
    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      age INTEGER NOT NULL,
      sex TEXT NOT NULL,
      phone_or_contact_ref TEXT,
      family_history TEXT NOT NULL,
      bmi_or_waist JSONB,
      activity_level TEXT NOT NULL,
      diet_pattern JSONB,
      prior_bp_glucose JSONB,
      symptoms JSONB,
      risk_score INTEGER NOT NULL,
      risk_tier TEXT NOT NULL,
      top_factors JSONB,
      all_factors JSONB,
      last_screening_date DATE,
      screening_status TEXT NOT NULL,
      recommended_action TEXT NOT NULL,
      open_care_gap BOOLEAN NOT NULL,
      catchment_or_chw_id TEXT NOT NULL,
      consent_flag BOOLEAN NOT NULL DEFAULT false,
      barrier_flags JSONB,
      source TEXT NOT NULL DEFAULT 'seed',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `;
}

async function seedIfEmpty() {
  const { rows } = await sql`SELECT COUNT(*)::int AS count FROM patients`;
  if (rows[0].count === 0) {
    const patients = RAW_SEED_PATIENTS.map((raw) => buildPatient({ ...raw, source: 'seed' }));
    for (const p of patients) await insertOne(p);
  }
}

// Call at the top of every API route. Cheap and idempotent (CREATE TABLE
// IF NOT EXISTS + a COUNT query), so no in-memory "already ensured" flag
// is needed — correctness matters more than shaving one query in a demo.
export async function ensureReady() {
  await ensureSchema();
  await seedIfEmpty();
}

function toISODate(value) {
  if (value == null) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

function mapRow(row) {
  return {
    ...row,
    last_screening_date: toISODate(row.last_screening_date),
  };
}

async function insertOne(p) {
  await sql`
    INSERT INTO patients (
      id, name, age, sex, phone_or_contact_ref, family_history, bmi_or_waist,
      activity_level, diet_pattern, prior_bp_glucose, symptoms, risk_score,
      risk_tier, top_factors, all_factors, last_screening_date, screening_status,
      recommended_action, open_care_gap, catchment_or_chw_id, consent_flag,
      barrier_flags, source, created_at, updated_at
    ) VALUES (
      ${p.id}, ${p.name}, ${p.age}, ${p.sex}, ${p.phone_or_contact_ref}, ${p.family_history},
      ${JSON.stringify(p.bmi_or_waist)}::jsonb, ${p.activity_level},
      ${JSON.stringify(p.diet_pattern)}::jsonb, ${JSON.stringify(p.prior_bp_glucose)}::jsonb,
      ${JSON.stringify(p.symptoms)}::jsonb, ${p.risk_score}, ${p.risk_tier},
      ${JSON.stringify(p.top_factors)}::jsonb, ${JSON.stringify(p.all_factors)}::jsonb,
      ${p.last_screening_date}, ${p.screening_status}, ${p.recommended_action}, ${p.open_care_gap},
      ${p.catchment_or_chw_id}, ${p.consent_flag}, ${JSON.stringify(p.barrier_flags)}::jsonb,
      ${p.source}, ${p.created_at}, ${p.updated_at}
    )
  `;
}

export async function getAllPatients() {
  const { rows } = await sql`SELECT * FROM patients ORDER BY created_at ASC`;
  return rows.map(mapRow);
}

export async function getPatientById(id) {
  const { rows } = await sql`SELECT * FROM patients WHERE id = ${id}`;
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function insertPatient(raw) {
  const patient = buildPatient({ ...raw, source: 'chat_intake' });
  await insertOne(patient);
  return patient;
}

// Re-runs risk scoring / care-gap logic against the existing record merged
// with `patch`, and persists the result. Used e.g. when a CHW marks a
// patient as freshly screened, or corrects an intake answer.
export async function updatePatientAndRescore(id, patch) {
  const existing = await getPatientById(id);
  if (!existing) return null;

  const merged = { ...existing, ...patch, id: existing.id, created_at: existing.created_at, source: existing.source };
  const rebuilt = buildPatient(merged);

  await sql`
    UPDATE patients SET
      name = ${rebuilt.name},
      age = ${rebuilt.age},
      sex = ${rebuilt.sex},
      phone_or_contact_ref = ${rebuilt.phone_or_contact_ref},
      family_history = ${rebuilt.family_history},
      bmi_or_waist = ${JSON.stringify(rebuilt.bmi_or_waist)}::jsonb,
      activity_level = ${rebuilt.activity_level},
      diet_pattern = ${JSON.stringify(rebuilt.diet_pattern)}::jsonb,
      prior_bp_glucose = ${JSON.stringify(rebuilt.prior_bp_glucose)}::jsonb,
      symptoms = ${JSON.stringify(rebuilt.symptoms)}::jsonb,
      risk_score = ${rebuilt.risk_score},
      risk_tier = ${rebuilt.risk_tier},
      top_factors = ${JSON.stringify(rebuilt.top_factors)}::jsonb,
      all_factors = ${JSON.stringify(rebuilt.all_factors)}::jsonb,
      last_screening_date = ${rebuilt.last_screening_date},
      screening_status = ${rebuilt.screening_status},
      recommended_action = ${rebuilt.recommended_action},
      open_care_gap = ${rebuilt.open_care_gap},
      catchment_or_chw_id = ${rebuilt.catchment_or_chw_id},
      consent_flag = ${rebuilt.consent_flag},
      barrier_flags = ${JSON.stringify(rebuilt.barrier_flags)}::jsonb,
      updated_at = ${rebuilt.updated_at}
    WHERE id = ${id}
  `;

  return rebuilt;
}

// Wipes all patients and reloads the 9 seed patients. Backs the "Reset
// demo data" button — this affects the shared database for everyone
// viewing the demo, which is acceptable for a prototype but worth noting.
export async function resetAndReseed() {
  await sql`DELETE FROM patients`;
  const patients = RAW_SEED_PATIENTS.map((raw) => buildPatient({ ...raw, source: 'seed' }));
  for (const p of patients) await insertOne(p);
  return patients;
}
