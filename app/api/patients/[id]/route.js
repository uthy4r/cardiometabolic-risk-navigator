import { NextResponse } from 'next/server';
import { ensureReady, getPatientById, updatePatientAndRescore } from '@/lib/db';

export const dynamic = 'force-dynamic';

// GET /api/patients/:id — full detail for the patient detail view
export async function GET(request, { params }) {
  await ensureReady();
  const patient = await getPatientById(params.id);
  if (!patient) return NextResponse.json({ error: 'Patient not found' }, { status: 404 });
  return NextResponse.json(patient);
}

// PATCH /api/patients/:id — merge the given fields into the existing raw
// inputs and re-run risk scoring + care-gap logic (e.g. recording that a
// patient was just screened, or correcting an intake answer).
export async function PATCH(request, { params }) {
  await ensureReady();
  const patch = await request.json();
  const updated = await updatePatientAndRescore(params.id, patch);
  if (!updated) return NextResponse.json({ error: 'Patient not found' }, { status: 404 });
  return NextResponse.json(updated);
}
