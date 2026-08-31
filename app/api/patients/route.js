import { NextResponse } from 'next/server';
import { ensureReady, getAllPatients } from '@/lib/db';
import { CATCHMENTS } from '@/lib/catchments';
import { daysBetween } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const SCREENED_PERIOD_DAYS = 30;
const TIER_RANK = { High: 0, Moderate: 1, Low: 2 };

// GET /api/patients?tier=All|High|Moderate|Low&gap=true&catchment=All|<id>
// Returns summary metrics (computed over ALL patients, ignoring filters)
// plus the filtered, risk-ranked worklist.
export async function GET(request) {
  await ensureReady();

  const { searchParams } = new URL(request.url);
  const tier = searchParams.get('tier') || 'All';
  const gapOnly = searchParams.get('gap') === 'true';
  const catchment = searchParams.get('catchment') || 'All';

  const all = await getAllPatients();

  const summary = {
    total: all.length,
    highRisk: all.filter((p) => p.risk_tier === 'High').length,
    openGaps: all.filter((p) => p.open_care_gap).length,
    screenedThisPeriod: all.filter(
      (p) => p.last_screening_date && daysBetween(p.last_screening_date) <= SCREENED_PERIOD_DAYS
    ).length,
  };

  let filtered = all;
  if (tier !== 'All') filtered = filtered.filter((p) => p.risk_tier === tier);
  if (gapOnly) filtered = filtered.filter((p) => p.open_care_gap);
  if (catchment !== 'All') filtered = filtered.filter((p) => p.catchment_or_chw_id === catchment);

  filtered = filtered.slice().sort((a, b) => {
    const tierDiff = TIER_RANK[a.risk_tier] - TIER_RANK[b.risk_tier];
    if (tierDiff !== 0) return tierDiff;
    const gapDiff = (b.open_care_gap ? 1 : 0) - (a.open_care_gap ? 1 : 0);
    if (gapDiff !== 0) return gapDiff;
    return b.risk_score - a.risk_score;
  });

  return NextResponse.json({ summary, patients: filtered, catchments: CATCHMENTS });
}
