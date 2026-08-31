import { NextResponse } from 'next/server';
import { ensureReady, insertPatient } from '@/lib/db';

export const dynamic = 'force-dynamic';

// POST /api/intake — create a patient from completed chat-intake answers.
export async function POST(request) {
  await ensureReady();

  let raw;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!raw || !raw.name || !raw.age || !raw.sex) {
    return NextResponse.json({ error: 'name, age, and sex are required' }, { status: 400 });
  }

  const patient = await insertPatient(raw);
  return NextResponse.json(patient, { status: 201 });
}
