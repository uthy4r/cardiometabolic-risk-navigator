# Cardiometabolic Risk Navigator (Prototype)

A demo prototype built for a grant application (Novo Nordisk Foundation
Global Science Summit Programme 2026), illustrating a decision-support tool
for identifying people at high risk of type 2 diabetes (T2DM) or
hypertension (HTN) in primary health centres, for piloting in Oyo State,
Nigeria through SRHIN.

**This is a demo prototype for grant illustration and pilot testing — not a
production clinical system.** It uses only mock/seeded data. Do not enter
real patient information.

## Phase 2: interactive, database-backed demo

This is the Next.js version of the prototype. Phase 1 (a static,
client-only HTML/CSS/JS build with no backend) is preserved under
[`legacy-static-prototype/`](./legacy-static-prototype) for reference —
it's no longer the app you run.

**Architecture**: a single Next.js (App Router) app. API routes are the
backend; there's no separate server to run or deploy.

- **Frontend** — `app/page.js` + `components/` — the same chat intake and
  CHW dashboard UI/UX as Phase 1 (same layout, filtering, risk-tier colour
  coding, patient detail view), ported to React. The frontend never
  computes risk or care-gap status itself — it only calls the API and
  renders what comes back.
- **Backend** — Next.js API routes under `app/api/`:
  - `GET /api/patients` — list patients (supports `?tier=`, `?gap=`,
    `?catchment=` filters) plus summary metrics
  - `GET /api/patients/[id]` — single patient detail
  - `PATCH /api/patients/[id]` — merge in changed inputs and re-run
    scoring (used by the "Mark as screened today" button in the detail
    view, a small extra to demonstrate live re-scoring)
  - `POST /api/intake` — create a patient from completed chat-intake
    answers
  - `POST /api/seed` — wipe and reload the 9 seed patients (backs the
    "Reset demo data" button)
- **Database** — Vercel Postgres, via the `@vercel/postgres` package. On
  every request, the API layer runs an idempotent `CREATE TABLE IF NOT
  EXISTS` and seeds the 9 demo patients if the table is empty — so there's
  no separate migration step to remember.
- **Business logic** — `lib/riskEngine.js`, `lib/careGap.js`, and
  `lib/patientFactory.js` are direct ports of the Phase 1 logic (same point
  system, same care-gap table including the 3 extrapolated cases, same 9
  seed patients), unchanged, now running server-side in the API routes.

## What "interactive" means here

Completing the chat intake POSTs to `/api/intake`, which writes a new
patient to Postgres. The dashboard re-fetches from the API as soon as that
happens (no page reload) and the new patient appears in the worklist. All
dashboard filtering and the patient detail view read live from the
database via the API — nothing is a static in-browser array anymore.

## Running locally

**Requirements**: Node.js 18.18+ (or 20+) and a Postgres database (see
below).

1. **Database**: create a Postgres store from the Vercel dashboard
   (Storage tab → Create Database → Postgres), or point at any Postgres
   instance you already have.
2. **Env vars**: copy `.env.local.example` to `.env.local` and fill in the
   values from that store (Vercel dashboard → Storage → your database →
   `.env.local` tab → copy snippet directly into the file). The only
   variable this app actually reads is:
   ```
   POSTGRES_URL=postgres://...
   ```
   The other `POSTGRES_*` variables in the snippet are harmless to keep
   but unused.
3. Install and run:
   ```
   npm install
   npm run dev
   ```
4. Open http://localhost:3000. The patients table is created and seeded
   automatically on the first API request.

To reset the data at any point, use the **Reset demo data** button in the
app (calls `POST /api/seed`), or hit that endpoint directly.

## Deploying to Vercel

1. Push this repo to GitHub (or GitLab/Bitbucket) and import it in the
   Vercel dashboard, **or** run `vercel` from this directory with the
   Vercel CLI.
2. If you haven't already, create the Postgres store from the Vercel
   dashboard (Storage tab → Create Database → Postgres) and connect it to
   this project — Vercel will offer to inject the `POSTGRES_*` environment
   variables into the project automatically when you do this from the
   project's Storage tab.
3. If you created the database separately, add the same env vars from
   `.env.local` to the project's Environment Variables settings
   (Settings → Environment Variables) for the Production/Preview/
   Development environments you plan to use.
4. Deploy. No build configuration is needed beyond the defaults — Next.js
   is auto-detected.

## What's simulated vs. what a live pilot would still need

| In this prototype | For a real pilot |
|---|---|
| Chat intake is a UI simulation that posts straight to this app's own API | Real integration with SRHIN's WhatsApp Business API (or USSD/SMS channel), with message delivery, retries, and session handling |
| Real Postgres database, but a single open table with no access control | Authentication and per-CHW accounts, with catchment-scoped access control (the data model's `catchment_or_chw_id` field is designed to support this — see below) |
| `phone_or_contact_ref` and `consent_flag` are mock/simulated, and the "Reset demo data" button wipes the shared database for anyone viewing the demo | Real consent capture (NDPR-compliant) and secure storage of contact details, with an audit trail and PII-handling controls appropriate for health data, and no shared "reset" affecting other users |
| No login — anyone with the URL sees the full worklist | A real identity/registration system, likely tied to SRHIN's existing patient records or a national ID scheme, plus CHW authentication |
| `barrier_flags` is an empty stub | The full patient-reported-barrier-aware action layer (asking *why* a patient hasn't attended screening and tailoring the recommendation) |

## Data model

Each patient record includes a `catchment_or_chw_id` field, and the demo
ships with two mock catchments/CHWs (`lib/catchments.js`), so the schema
already supports multiple CHWs even though the dashboard shows one
worklist (filterable by catchment) rather than separate CHW logins.

## Project structure

```
app/
  layout.js              Root layout, imports globals.css
  globals.css             All styling
  page.js                 App shell: view routing (dashboard/intake), reset handling
  api/
    patients/route.js         GET (list + filters + summary)
    patients/[id]/route.js    GET (detail), PATCH (re-score)
    intake/route.js           POST (create from chat intake)
    seed/route.js             POST (reset + reseed)
components/
  NavHeader.jsx            Top nav, demo banner, reset button
  Dashboard.jsx            Summary cards, filters, worklist
  PatientDetailModal.jsx   Patient detail view (factor breakdown, actions)
  ChatIntake.jsx           Chat intake simulator
lib/
  utils.js                 Date helpers
  riskEngine.js            Risk scoring engine (the point system)
  careGap.js               Screening-status + recommended-action logic
  catchments.js            Demo catchment/CHW config
  patientFactory.js        Builds a full patient record from raw inputs
  seedData.js              9 mock demo patients (raw inputs)
  db.js                    Postgres access (schema, seeding, CRUD, re-scoring)
legacy-static-prototype/   Phase 1 static HTML/CSS/JS build (reference only)
```

## A note on how this was built

This environment didn't have Node.js, npm, or a Postgres client installed,
so `npm install`, `next dev`, and a real end-to-end run against the
Postgres database could not be executed here. The risk engine and
care-gap logic are unchanged from Phase 1, which *was* validated (all 9
seed patients checked against their intended tier/action, plus the
symptom-escalation cap, via a headless-browser test harness — see the
Phase 1 conversation). The Next.js/API/Postgres plumbing in this phase has
been written carefully against documented Next.js App Router and
`@vercel/postgres` patterns, but you should run `npm install && npm run
dev` locally as the first real end-to-end check before deploying.
