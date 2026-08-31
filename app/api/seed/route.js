import { NextResponse } from 'next/server';
import { ensureSchema, resetAndReseed } from '@/lib/db';

export const dynamic = 'force-dynamic';

// POST /api/seed — wipes the patients table and reloads the 9 seed
// patients. Backs the "Reset demo data" button in the UI.
export async function POST() {
  await ensureSchema();
  const patients = await resetAndReseed();
  return NextResponse.json({ count: patients.length });
}
