# Spectra Gardens — Production Readiness Assessment & Remediation Plan

**Status:** Not ready for production. The architecture is sound; the delivered experience and several revenue paths are not.
**Date:** 30 November 2026
**Scope:** Security, booking/payment correctness, UX/accessibility, test/CI/operations, and the supplied `Dimensions.docx` desktop UI specification.
**Method:** Source audit of `src/`, `drizzle/`, configuration and design documents; execution of every check in `npm run check`; review of `Dimensions.docx` (attached 30 Nov 2026).
**Related:** [`PLAN.md`](PLAN.md) (project brief), [`DESIGN.md`](../DESIGN.md) (design/implementation brief and open-decision register).

---

## 1. Executive summary

The codebase is a well-conceived **modular monolith**: a versioned Drizzle schema with strong database constraints, server-generated immutable price snapshots, row-locked holds, signature-verified webhooks, a least-privilege staff authorization matrix, and a transactional outbox. Those decisions are the right foundation.

They are not, however, reflected in the shipped product:

1. **The root journey is a hardcoded demo.** `/` → `/plots` → summary → details → review → payment → confirmation uses `src/components/flow/flow-data.ts` for plots, prices, advance and tax, and renders unguarded fake payment outcomes. No booking, hold, payment or inventory API is called.
2. **Several revenue paths are broken** even in the real `/villa/[villaId]` flow: a webhook/order-commit race returns a permanent 404, refunds are never executed, a confirmed villa is never released, and a routine price change wedges a booking into a permanent 409.
3. **The quality gate is red** and nothing enforces it. There is no CI, no README, and DESIGN.md documents controls that do not exist.
4. **Production safety defaults are unsafe**: `APP_ENV` defaults to `development`, placeholder secrets satisfy validation, and a hardcoded session-secret fallback exists.
5. **Verification is shallow at the boundaries**: domain logic is well tested, but no route handler, real repository, database constraint or browser flow has any automated coverage.
6. **UX/accessibility work remains**: hidden skip link, SVG plots inside `role="img"`, missing supporting/staff pages, and a fixed-viewport layout that conflicts with the newly supplied desktop spec.

The attached `Dimensions.docx` is a **new authoritative-looking measurement source** that conflicts with the current token scale and with DESIGN.md's own measurements. It must be reconciled and its font directive resolved before visual sign-off.

---

## 2. Baseline: checks executed today

| Command | Result | Detail |
|---|---|---|
| `npm run format:check` | **FAIL** | 5 files: `(public)/plots/layout.tsx`, `flow/checkout-art.tsx`, `flow/flow-chrome.tsx`, `flow/flow-shell.tsx`, `flow/summary-page.test.tsx` |
| `npm run lint` | PASS | — |
| `npm run typecheck` | PASS | — |
| `npm test` | **FAIL** | 3 failed / 128 passed (131 total): `page.test.tsx`, `plot-picker.test.tsx`, `summary-page.test.tsx` — assertions stale after the redesign |
| `npm run build` | PASS | Next.js 16.4.6, 11 static pages + 17 dynamic routes |
| `npm run check` | **FAIL** | Short-circuits at `format:check`; no CI invokes it |
| `.github/workflows/` | **EMPTY** | No workflow files, despite DESIGN.md:675,704 claiming CI |
| `README.md` | **ABSENT** | Deleted in commit `5309d8d`; DESIGN.md:753-758 claims it exists |

The three failing tests are stale expectations ("Indicative floor plan" text, "Plot details" hover preview, and an accessible name for the highlighted site plan), not evidence of broken runtime behaviour. They still must be fixed before any gate is trusted.

---

## 3. Launch blockers (P0)

### 3.1 Deployment, secrets and access control

| # | Finding | Evidence | Fix |
|---|---|---|---|
| S1 | `APP_ENV` defaults to `development`; all production superRefine checks, required-secret checks, HTTPS checks and dev-only endpoint guards are gated on it. An unset value in production silently disables security controls and exposes `/api/payments/sandbox` and dev fixtures. | `src/lib/env-schema.ts:39`, `:69-110`; `src/instrumentation.ts:6-10`; `src/app/api/payments/sandbox/route.ts:27-31`; `src/fixtures/guard.ts:14-27` | Derive the environment from `NODE_ENV`/`VERCEL_ENV`; fail startup unless production is explicit; gate dev-only endpoints on an affirmative non-production check. |
| S2 | Placeholder secrets pass validation. All secrets use `z.string().min(16)`; `.env.example` ships 43-character `replace-with-…` values that pass. With them deployed an attacker can forge webhook HMACs, session cookies and worker calls. | `src/lib/env-schema.ts:53-59`, `:94-110`; `.env.example:24-32`; `src/modules/payments/sandbox-provider.ts:27-35,128-135`; `src/modules/bookings/session.server.ts:16-32` | In production reject `/replace-with\|change-me\|development\|your-/`, require ≥32 chars and entropy, fail startup. |
| S3 | Hardcoded guest-session fallback secret is used whenever `GUEST_SESSION_SECRET` is unset; it never calls validated env access. | `src/modules/bookings/session.server.ts:11-18` | Remove the fallback; require the validated secret for all modes except tests. |
| S4 | No rate limiting on holds, booking-details, order creation, webhook or staff-token verification. Enables hold exhaustion, PII-write abuse and brute force. | `src/app/api/holds/route.ts:14-26`; `src/app/api/booking-details/route.ts:17-31`; `src/app/api/payments/orders/route.ts:22-37`; `src/app/api/payments/webhook/route.ts:8-22`; `src/modules/staff/staff-session.server.ts:67-77`; `src/lib/errors.ts:7,18,30` (definition only) | Per-IP/per-session limits at the edge or in handlers, plus auth-failure throttling. |
| S5 | Database protection is a one-time `REVOKE`; RLS is not enabled on any table and no browser client currently exists to exploit it. Future client-side reads would be undefended. | `drizzle/0000_initial_schema.sql:466-484`; `drizzle/meta/0005_snapshot.json` (`isRLSEnabled: false`); `src/lib/supabase/client.ts` | Enable RLS with explicit policies; add a migration that enforces revocation/RLS for new tables. |
| S6 | Cookie `Secure` flag derives from `NODE_ENV`, not validated `APP_ENV`; CSRF check compares hostname only and trusts the request Host header. | `src/modules/bookings/session.server.ts:34-43`, `:51-59` | Use validated `APP_ENV` and compare full normalized origin to `APP_BASE_URL`. |
| S7 | Outbox cron runs once daily (21:00 UTC), while backoff/stale-claim semantics assume 1–5 minute invocation. Hold expiry, notification retries and stale-lock recovery are delayed up to 24 hours. `CRON_SECRET` is optional in `.env.example`, so the worker returns 503 with the example config. | `vercel.json:3-7`; `DESIGN.md:852,886`; `src/modules/outbox/outbox-worker.server.ts:16-23`; `src/app/api/internal/outbox/route.ts:45` | Change schedule to `*/5 * * * *`; make `CRON_SECRET` required in production. |

**Verified controls (no finding):** all seven staff route handlers call `authorizeStaffRequest(...)` before reading bodies; roles are rechecked in `staff-domain.ts:207-332`; Supabase tokens are verified via `/auth/v1/user`; role comes from the database `staffProfiles` table, not the token; the service-role key has zero usages in `src/`; webhooks use the raw body, HMAC-SHA256 with constant-time comparison, 5-minute timestamp tolerance and event-ID dedupe; all handlers use zod `safeParse`; no user input is interpolated into SQL.

### 3.2 Booking and payment correctness

| # | Finding | Evidence | Fix |
|---|---|---|---|
| D1 | **Webhook before order commit is permanently dropped.** `createOrder()` and `attachProviderOrder()` run in two transactions; `providerOrderId` is unknown to the webhook until the second commits. `unknown_payment` returns HTTP 404, which real providers treat as permanent. Customer can be charged with no booking. | `src/modules/payments/payment-domain.ts:338-359`; `src/modules/payments/payment-repository.server.ts:286-324`; `src/modules/payments/webhook-handler.server.ts:51-60` | Persist the provider order before contacting the provider; return 5xx/429 for unknown orders; add a reconciliation job for stuck payments. |
| D2 | **Refunds never execute and villas are never released.** Refunds stay `requested`; no code moves them to `queued/processing/succeeded`, no code sets booking `refunded`, and confirmation permanently sets `villas.status='booked'`. `createHold` rejects non-`available` villas. Double-payers are never refunded. | `src/modules/payments/payment-repository.server.ts:428-443`; `src/modules/staff/staff-repository.server.ts:263-301`; `payment-repository.server.ts:406-410`; `src/modules/bookings/hold-domain.ts:129-131`; `src/modules/notifications/notification-handlers.server.ts:16-29` | Implement a refund processor driven by the outbox; set booking/villa statuses on `refunded`; keep an audit trail. |
| D3 | **Price change wedges a booking.** `quoteMatchesSnapshot()` returns `quote_changed` → hard 409 with no re-quote or cancel path. The `pending_payment` booking remains live and blocks every other buyer. | `payment-domain.ts:299-303`; `src/app/api/payments/orders/route.ts:51-61`; `src/db/schema/index.ts:301-303` | Add explicit re-quote confirmation and a cancel/release path; expire stale pending bookings. |
| D4 | **Concurrent same-key orders can call the provider twice.** The booking row lock is released before the provider call; retries with no `providerOrderId` call `createOrder()` again. Masked in sandbox only by deterministic order IDs. | `payment-domain.ts:277-283`, `:315-359`; `payment-repository.server.ts:264-272`; `drizzle/0000_initial_schema.sql:337-351` | Claim/persist a provider order id before the external call, or keep the lock across it. |
| D5 | Staff can withdraw or unpublish a villa with a live booking (only holds are checked); confirmation then overrides the withdrawal. | `src/modules/staff/staff-repository.server.ts:91-125`; `payment-repository.server.ts:406-410` | Check live bookings in staff status changes; reject or serialize. |
| D6 | Inline refund insert inside the webhook transaction can breach the cumulative-refund trigger, rolling back confirmation and retrying forever. | `payment-domain.ts:452-461`; `drizzle/0000_initial_schema.sql:375-402` | Enqueue a refund request to the outbox instead of inserting inline. |
| D7 | Outbox `completeEvent`/`retryEvent`/`deadLetterEvent` update by event ID only, with no `status='processing'`/lease predicate. A slow worker can resurrect or lose an event after stale-claim recovery. | `src/modules/outbox/outbox-repository.server.ts:123-155`, `:48-79` | Add ownership/lease predicates to all terminal updates. |
| D8 | Late success after cancellation creates a refund request that can never execute (D2); the customer is charged with no booking and no refund. | `payment-domain.ts:452-462`, `:499-501`; `drizzle/0000_initial_schema.sql:432-437` | Fix with D2 plus a terminal-state policy for late events. |
| D9 | Minor: inclusive-tax rounding can be off by one paise because an odd denominator truncates the half-up offset. `payment.unknown` can resurrect a failed payment. | `src/modules/bookings/hold-pricing.ts:29-35`; `payment-domain.ts:428-445`; `drizzle/0006_payment_late_outcomes.sql:19` | Correct rounding; tighten `unknown` transition guards. |

**Verified controls:** villa-row `SELECT … FOR UPDATE` plus a partial unique index prevents double active holds; price/currency are always server snapshots in integer paise; webhook signature verification precedes state change; booking confirmation happens only inside `applyPaymentEvent`; event-ID dedupe is enforced by a unique index; outbox claiming uses `FOR UPDATE SKIP LOCKED`.

### 3.3 Product surface and UX

| # | Finding | Evidence | Fix |
|---|---|---|---|
| U1 | The entire `/plots` journey is a hardcoded demo: prices, 10% advance and 5% tax are client constants; payment outcomes are unguarded buttons; booking references are `Math.random()`; no API is called. | `src/components/flow/flow-data.ts:25-41,52-62,73-85`; `src/components/flow/payment-page.tsx:42-63`; `src/components/flow/flow-provider.tsx:137-139`; `src/components/flow/confirmation-page.tsx:105,123` | Gate all demo paths behind development/test or replace with the real API-backed flow. |
| U2 | Required supporting routes do not exist; no enquiry module or waitlist; no staff UI anywhere under `src/app/`. | `DESIGN.md:99,412,736`; `src/app/` (no `admin/`, no `amenities`/`location`/`gallery`/`contact`/`terms`/`refund`/`privacy`) | Add honest "content pending approval" pages, enquiry/waitlist capture, and role-protected read-first staff screens. |
| U3 | Site-wide `robots: noindex`. | `src/app/layout.tsx:18-21` | Remove before launch; add canonical/OG metadata. |
| U4 | Skip link is hidden across the primary flow and there are multiple `id="main-content"` landmarks; nested `<main>` elements. | `src/app/globals.css:3074`; `src/components/flow/flow-shell.tsx:24`; `(public)/layout.tsx:10`; `(public)/page.tsx:26`; `error.tsx:20`; `not-found.tsx:7` | One main landmark per page; restore a working skip link; do not render site chrome via CSS hiding. |
| U5 | Interactive plots are `<g role="button">` descendants of an SVG with `role="img"`, making them presentational to assistive tech. Selection is CSS-only (no `aria-pressed`); hover preview has no keyboard `focusin` equivalent. | `public/moolaparambu-site-plan.svg:3,39-74`; `src/components/inventory/asset-site-plan.tsx:181-201,224-230`; `src/components/flow/plot-picker.tsx:116` | Use overlaid real buttons or `role="group"` with labelled controls; add `aria-pressed` and focus preview. |
| U6 | Fixed viewport (`100svh`, `overflow:hidden`) plus `wheel.preventDefault()` prevents page scrolling on tall content; no bottom sheet on `/plots`; on-screen keyboards can cover inputs. | `src/components/flow/flow.css:5-9,21-28,596-606,1059-1064`; `summary-page.tsx:59-71` | Allow internal scrolling or page scroll outside the map; implement the required ≤860px focus-trapped sheet; use `dvh` handling. |
| U7 | ~10 links target a `/#villa-map` anchor that does not exist; `/villa/[villaId]` is orphaned. Terms link points back to `/summary`. | `src/components/booking/villa-booking-flow.tsx:130,651,1006,1020,1040,1057,1115,1130,1138`; `villa/[villaId]/page.tsx:45,88`; `flow/details-page.tsx:200-202` | Add the anchor or redirect links; wire the plan viewer; point terms at the terms page. |

### 3.4 Verification and operations

- **No CI** (`.github/workflows/` empty), no README, no branch protection, no deploy/migration pipeline. DESIGN.md:675,704,753-758 claim otherwise.
- **No HTTP or repository tests.** Every route handler and `*.repository.server.ts` is untested; concurrency is proven only against in-memory fakes (`hold-domain.test.ts:21-27`), never against `FOR UPDATE` + partial indexes or the schema triggers (`0000_initial_schema.sql:210-233,237-464`). PLAN.md:24-29 scenarios not covered: real double-click Pay, delayed/repeated webhooks through the real handler, browser closure with real status route, duplicate-payment refund trigger, price changes across open maps.
- **No request IDs/tracing** despite `DESIGN.md:641`; `logger.child()` (`src/lib/logger.ts:73-91`) is never used with a request ID. No metrics, no alerting on `dead_letter` rows, no readiness probe (`api/health/route.ts:7-23` is liveness only), no `global-error.tsx`; `error.tsx:16` uses `console.error`.
- **Migration drift:** `drizzle/0004_snapshot.json:68-72` says `terms_version` NOT NULL, but `0004_foamy_inhumans.sql:1` does not; `0005` drops a constraint that was never created. No seed script, no `docker-compose`/Dockerfile, no rollback path (all migrations forward-only).

---

## 4. Features to ADD

1. **Staff UI (read-first):** inventory/status, pricing, active holds, bookings, payments/refunds, plans/specs, content, enquiries. Every screen re-checks the server role matrix. Add a sensitive-change audit log (D-18).
2. **Supporting public pages:** `/amenities`, `/location`, `/gallery`, `/contact`, `/terms`, `/refund`, `/privacy` with honest "content pending approval" states; enquiry form with spam controls (D-23); sold-out waitlist.
3. **Real data wiring:** connect `/plots` to `/api/villas` and the booking APIs, or retire it in favour of `/villa/[villaId]`. Implement the required 15–30 s status polling with hidden-tab pause and selection/zoom persistence.
4. **Refund and reconciliation processor:** execute queued refunds through the provider interface, release villas, move bookings to `refunded`, and reconcile charges with no booking.
5. **Recovery flows:** re-quote/cancel for `quote_changed`, cancellation/release of stale pending bookings, explicit retry for webhook 5xx.
6. **Security/rate limiting:** edge rate limits, RLS policies, full-origin CSRF comparison, required production secrets.
7. **Observability:** request IDs on all handlers, a DB-backed readiness endpoint, dead-letter and webhook-failure alerts, `global-error.tsx`, structured error-boundary logging.
8. **Engineering infrastructure:** GitHub Actions running `npm run check`, root README, `db:seed`, local Postgres compose, `test:integration` with real Postgres, route-handler tests, browser/e2e smoke tests.
9. **SEO:** remove `noindex`, add canonical/OG metadata and a sitemap (analytics only after approval, D-24).
10. **Floor-plan journey:** wire `src/components/inventory/villa-plan-viewer.tsx` into a live route (it is currently test-only), since every Moolaparambu plot has `hasFloorPlan: false`.

## 5. Features/code to REMOVE or GATE

- **Fake payment outcomes** in `src/components/flow/payment-page.tsx:42-63`; demo confirmation in `confirmation-page.tsx:105,123`; random references in `flow-provider.tsx:137-139`; demo prices/advance/tax in `flow-data.ts:25-41,52-62` presented as a real payable total (`summary-page.tsx:202-219`). Gate behind `APP_ENV=development|test` or delete.
- **Dead wireframe demo:** `src/components/wireframe/wireframe-flow.tsx` (~1,345 lines, used only by its own test), `wireframe-data.ts`, `wireframe-flow.test.tsx`. **Keep `wireframe.css`** — it is imported by live pages (`(public)/page.tsx:11`, `(public)/plots/layout.tsx:6`); migrate the needed rules first.
- **Unused component:** `src/components/inventory/villa-plan-viewer.tsx` (test-only) — delete or wire in (see ADD #10).
- **Sample contact identities:** `src/components/site-footer.tsx:3-4`, `src/components/site-menu.tsx:51-53` (`+91 90000 00000`) and their assertions; dead wireframe `tel:+917510544444`. Replace with "Contact details pending approval".
- **Structural duplication:** CSS hiding of site header/footer/skip link via `body:has(#wireframe-app)` (`globals.css:3071-3080`); duplicate `id="main-content"` landmarks; hardcoded session fallback; placeholder-accepting secret validation.
- **Bad links:** `/#villa-map` targets with no anchor; the 404 path `/plots/[plotId]/floor-plan`.

---

## 6. `Dimensions.docx` reconciliation (attached 30 Nov 2026)

The document supplies desktop measurements at a **1536×1024 reference viewport** and states: *"The font family should be identified from the original approved design. Do not arbitrarily substitute fonts."*

| Spec | Current code | Conflict / action |
|---|---|---|
| Main container 1260px max | `--sg-content-max: 1320px`, `--sg-flow-max: 1440px` (`globals.css:82-83`) | Choose one source of truth; update tokens or the spec. |
| Header 54–56px, padding 30px | `--sg-header-height: 76px` (`globals.css:85`), flow header `min-height: 56px` (`flow.css:78`) | The two UIs disagree; align. |
| Main heading 40–42px; page heading 40px | `flow.css:201` `clamp(26px,3vw,34px)`; hero `clamp(52px,6.2vw,88px)` (`globals.css:484`) | Resolve against the fixed-viewport layout. |
| Body 14px, labels 13px | `--fs-base: 16px`, `--fs-xs: 12px` (`globals.css:60-62`) | Retune the type scale. |
| Buttons 42–44px, inputs 40–44px | `flow.css:264` `min-height: 48px`; inputs ~46px | Align or record deviation. |
| Card radius 4–6px, padding 20–24px | `--sg-radius-md: 5px`, `padding: var(--sp-24)` | Close enough; keep. |
| Section spacing 20–24px | `clamp(40px,8vh,96px)` (`globals.css:475`) | Major mismatch with the doc. |
| Plot map 470×340px, details card 300×290px; gap 20px | Fit-to-viewport `100svh` panels (`flow.css:5-28`) | Decide: fixed-size conventional page vs locked app shell. |
| Form section 340–380px, summary 300×245px | Flow plan layout uses flexible strips | Align at the 1536×1024 breakpoint. |
| Footer 11–12px | `--fs-xs: 12px` | Close enough. |
| Font must be approved | Inter/system + Georgia accent; D-19 open | **Blocking** for visual sign-off; obtain the approved face. |

The fixed-viewport rule in DESIGN.md §15.19 ("every screen fits the viewport without page scrolling") conflicts with a 1260px conventional container and 40px headings. Treat this as an open decision, not an implementation detail.

---

## 7. Prioritized remediation roadmap

### Phase 0 — Unblock the gate (days 1–3)
- Fix the 5 Prettier failures and 3 stale tests; make `npm run check` green.
- Add a GitHub Actions workflow running `npm run check` on PR and push; remove false CI/README claims from DESIGN.md.
- Restore a root README (install, env, migrate, seed, run, deploy).
- Change `vercel.json` cron to every 5 minutes; make `CRON_SECRET` required.
- Make env validation fail closed (`APP_ENV` from `NODE_ENV`/`VERCEL_ENV`, reject placeholders, remove hardcoded session fallback).
- **Exit:** green gate enforced by CI; production startup rejects placeholder/missing configuration.

### Phase 1 — Revenue correctness (week 1–2)
- Fix webhook commit race and 404 handling; add reconciliation.
- Implement refund execution, villa release, and booking `refunded` state.
- Add re-quote/cancel for `quote_changed`; expire stale pending bookings.
- Make provider-order creation idempotent under concurrency; add lease predicates to outbox updates; check live bookings in staff status changes.
- **Exit:** real-Postgres integration tests for holds, webhook dedupe, refund caps, outbox claiming and price drift.

### Phase 2 — Real product surface (week 2–3)
- Wire `/plots` to real APIs or retire it; remove all ungated fake payment/confirmation paths.
- Add supporting "content pending" pages, enquiry, waitlist, and read-first staff screens.
- Fix broken anchors and wire the floor-plan viewer.
- **Exit:** no production-reachable fake booking or payment path; every specified route exists.

### Phase 3 — Operations and hardening (week 3–4)
- Rate limiting, RLS, full-origin CSRF, request IDs, readiness probe, dead-letter/webhook alerts, `global-error.tsx`.
- Fix migration drift; add seed script, local DB compose, backup/restore runbook.
- Accessibility: skip link, single `<main>`, real plot buttons with `aria-pressed`, keyboard preview, bottom sheets, scroll handling.
- **Exit:** runbook + alerts verified in staging; WCAG 2.2 AA keyboard path passes.

### Phase 4 — Client sign-off and visual QA (after approvals)
- Resolve D-02 (provider), D-07 (refund terms), D-08 (hold duration), D-14 (legal/contact), D-15 (inventory/plans/prices), D-18 (roles/audit), D-19 (fonts/dark mode).
- Reconcile `Dimensions.docx` with DESIGN.md and the approved font; visual QA at 1536×1024, 320px and 200% zoom.
- **Exit:** only then enable `PAYMENTS_LIVE_ENABLED` with a real provider and approved data.

---

## 8. Definition of done for "production grade"

- [ ] `npm run check` green on every PR, enforced by CI.
- [ ] No placeholder or hardcoded secret can reach production; `APP_ENV` is explicit.
- [ ] A payment can never be confirmed without a verified event; every charge has a reconciliation path.
- [ ] Refunds execute end-to-end; no villa is permanently locked by a stale booking or hold.
- [ ] Rate limits on all public mutation endpoints; RLS enabled; audit log for sensitive staff changes.
- [ ] Real-Postgres integration and route-handler tests for the PLAN.md test plan.
- [ ] Alerting for dead-letter outbox rows, webhook failures and DB/readiness outages.
- [ ] All specified public and staff routes exist with honest content states.
- [ ] WCAG 2.2 AA keyboard/screen-reader path verified; `Dimensions.docx` and font choices resolved.
- [ ] Approved inventory, prices, legal copy and assets loaded; live payments enabled only after sign-off.

---

## 9. Appendix — critical files with zero automated coverage

```
src/app/api/holds/route.ts
src/app/api/booking-details/route.ts
src/app/api/villas/route.ts
src/app/api/health/route.ts
src/app/api/internal/outbox/route.ts
src/app/api/payments/{orders,status,webhook,sandbox}/route.ts
src/app/api/staff/{bookings,payments,plans,pricing,refunds,inventory,inventory/[villaId]}/route.ts
src/modules/bookings/{hold-repository.server.ts,active-hold.server.ts}
src/modules/payments/{payment-repository.server.ts,webhook-handler.server.ts}
src/modules/outbox/{outbox-repository.server.ts,outbox-worker.server.ts}
src/modules/notifications/notification-handlers.server.ts
src/modules/staff/{staff-repository.server.ts,staff-session.server.ts}
src/modules/inventory/public-inventory.server.ts
src/instrumentation.ts
src/lib/{env.ts,public-env.ts}
src/db/client.ts
drizzle/0000_initial_schema.sql (constraints and triggers)
```
