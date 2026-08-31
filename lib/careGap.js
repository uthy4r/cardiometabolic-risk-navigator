/**
 * Cardiometabolic Risk Navigator — Care-Gap Decision Logic
 *
 * Ported unchanged from the Phase 1 static prototype
 * (`legacy-static-prototype/js/careGap.js`).
 *
 * Cross-references risk tier against screening history to produce a
 * recommended next action. The core 6 rows come directly from the spec
 * table. Three cells aren't in that table (High+recently screened,
 * Moderate+screened-over-12-months-ago, Low+screened-over-12-months-ago) —
 * these are filled in by extrapolating the same pattern (a person who is
 * overdue is treated like "never screened" for that tier; a High-risk
 * person is never told "no action", even if recently screened).
 */
import { daysBetween } from './utils.js';

export const CARE_GAP_TABLE = {
  High: {
    never: { action: 'Urgent screening referral', gap: true },
    overdue: { action: 'Repeat screening', gap: true },
    recent: { action: 'Monitor closely; re-check in 3 months', gap: true },
  },
  Moderate: {
    never: { action: 'Routine screening within 3 months', gap: true },
    overdue: { action: 'Routine screening within 3 months', gap: true },
    recent: { action: 'No action; re-check in 6 months', gap: false },
  },
  Low: {
    never: { action: 'Routine screening within 12 months', gap: true },
    overdue: { action: 'Routine screening within 12 months', gap: true },
    recent: { action: 'No action; re-check in 12 months', gap: false },
  },
};

export function getScreeningStatus(lastScreeningDate) {
  if (!lastScreeningDate) return 'never';
  const days = daysBetween(lastScreeningDate);
  return days <= 365 ? 'recent' : 'overdue';
}

export function computeCareGap(tier, screeningStatus) {
  const row = CARE_GAP_TABLE[tier][screeningStatus];
  return {
    screening_status: screeningStatus,
    recommended_action: row.action,
    open_care_gap: row.gap,
  };
}
