# KhayrCircle

**Goodness grows together.**
*Different lives. Different struggles. One shared community.*
*Give quietly. Receive with dignity. Care collectively.*
*Anonymous to the public. Accountable to the platform.*

KhayrCircle is a nonprofit community care platform prepared as a secure competition preview for the **BuildGood Ramadan Global Buildathon**, with an initial real-world community pilot planned for **Barrie, Ontario** (expanding later across the Greater Toronto Area).

---

## Two Zero-Registration Demo Experiences

Visitors and judges can evaluate KhayrCircle directly from the landing page (`/`) without signing up or touching live records:

1. **Explore the Full Platform (`/demo/sign-in`):** Launches an interactive, full-platform local browser-session demonstration (always opening in ordinary Member mode) pre-populated with interconnected fictional Barrie scenarios — including the flagship Barrie family physician pledge of **10 complimentary monthly consultations** for uninsured neighbours experiencing financial hardship, practical support offers/requests, recurring Khayr Pledges, private Care Circles, Community Table gatherings, Partner Organizations, Community Impact, and a clearly labelled simulated-reviewer toggle. Every action runs strictly in isolated local session state with fail-closed transport blocking all production `/api/` requests, plus one-click Reset Demo and Exit Demo controls.
2. **Judge Guided Tour (`/demo`):** A self-contained six-story walkthrough (International Student, Elderly Neighbour Care Circle, Family Hardship Khayr Pledge, Professional Giving, Mosque & Business Community Table, and Governance & Impact) with an interactive local activity log and one-click reset.

---

## Architecture Overview

KhayrCircle is built as a TypeScript pnpm monorepo:

- **Frontend (`artifacts/khayr-circle`):** React 19, Vite, Wouter, TanStack React Query, Clerk React, Playfair Display + Manrope typography, and the KhayrCircle Forest Emerald (`#092E25`), Champagne Gold (`#D4B77D`), Warm Ivory (`#F8F5ED`), and Obsidian (`#171C19`) design system.
- **API Server (`artifacts/api-server`):** Express 5, TypeScript, Zod request/response validation, Clerk server authentication (`@clerk/express`), Pino structured logging, server-enforced Competition Preview Mode, and scoped in-memory rate limiting.
- **Database (`lib/db`):** PostgreSQL with Drizzle ORM.
- **Contract-First API (`lib/api-spec`, `lib/api-zod`, `lib/api-client-react`):** OpenAPI 3.1 specification with Orval-generated Zod validators and React Query hooks, plus a fail-closed demo transport layer (`custom-fetch.ts`) that isolates demo sessions from production APIs and caches.

---

## Implemented Platform Modules

1. **Member Onboarding & Private Profile (`/onboarding`, `/dashboard`, `/settings`):** Single private account per member (no public profiles), verified email enforcement, privacy/guidelines acknowledgement, active commitment tracking, and account deletion request workflow.
2. **Offer Support & Mutual Fulfilment (`/explore`, `/activity`, `/support/*`, `/matches/*`):** One-time practical contributions and support requests, atomic quantity reservations with intelligent single-slot limits (1 per request for individual appointments, rides, visits, and sessions; multi-quantity selection for food, groceries, and household items), activity-specific action labels, simplified pairing controls shown only when a compatible listing exists, mutual acceptance, contextual subtype-aware coordination (pickup/delivery for goods; external channels for regulated professionals; sessions for tutoring/mentoring), direct private messaging, optional structured coordination details, and independent two-party completion. Cash, gift cards, and e-transfers are prohibited.
3. **Khayr Pledges (`/pledges`):** Weekly and monthly recurring generosity (one-time contributions use Offer Support; historical one-time pledge records remain preserved and manageable) with automatic anchored period renewal, separate period capacity, pause/resume/discontinue controls, and zero donor rankings or leaderboards.
4. **Care Circles (`/circles`):** Private, consent-based sustained care circles with revocable beneficiary consent, ordinary coordinators (no platform admin approval required), hashed single-use invitations, coordinator-only assignment proposals with independent volunteer acceptance, rolling task schedules, cross-circle daily conflict protection, and strict isolation from organizations and administrators.
5. **Professional Giving (`/professionals`):** Complimentary mentorship, tutoring, and manually verified regulated professional connections whose actual regulated services occur strictly through external professional practices (no medical, legal, or financial records stored on-platform). Shares underlying contribution records with Explore, My Activity, and Dashboard.
6. **Community Table (`/table`):** Adults-only pilot shared meals and community gatherings at reviewed public venues, with manual host approval, dietary notes, Eastern-time deadlines, host-recorded attendance, and venue address reveal only to confirmed guests.
7. **Partner & Organization Portal (`/organizations`):** Independent review for mosques, charities, nonprofits, community organizations, and local businesses; scoped team roles, volunteer tasks, cross-organization collaborations, and organizational contributions sharing the same underlying support/pledge/table ledgers without exposing beneficiary identities or granting platform admin rights.
8. **Community Impact (`/impact`):** Honest, separated measurement units with server-side small-count privacy suppression (counts of 1 or 2 returned as `"fewer than 3"` including for Barrie, plus complementary anti-reconstruction suppression on platform totals) and zero fabricated volunteer hours.
9. **Administration, Safeguarding & Audit (`/admin`):** Denied-by-default database-owned reviewer access (`professional_reviewers`), forward-only safeguarding report transitions, self-review locks, commitment-preserving account restrictions, and an immutable administrative audit trail.
10. **Public Informational Pages (`/privacy`, `/terms`, `/about`):** Preliminary competition-preview Privacy Policy, Terms of Use, and About/Contact pages.

---

## Security & Isolation Controls

- **Fail-Closed Demo Isolation:** When Explore the Full Platform is active, `custom-fetch.ts` intercepts all API calls in-memory against local session state, never invokes `fetch()`, never reads auth tokens, and never falls through to production endpoints. Separate React Query caches and session epoch guards discard any stale cross-session responses. Simulated reviewer privileges exist strictly in local browser state and cannot grant real administrative access.
- **Competition Preview Mode:** Controlled server-side via `COMPETITION_PREVIEW_MODE`. When active (and by fail-safe default in `NODE_ENV=production` if unset or invalid), public visitors can browse `/`, `/demo`, `/demo/sign-in`, `/privacy`, `/terms`, and `/about` without signing in, while unrestricted public onboarding and mutating community API calls return `403 COMPETITION_PREVIEW_ACTIVE` unless the verified account email is explicitly listed in `PREVIEW_ALLOWED_EMAILS`.
- **Rate Limiting:** Scoped in-memory rate limits protect onboarding, offer/request creation, reservations/matching, private messaging, invitations, applications, safeguarding reports, administrative mutations, and deletion requests, returning `429 Too Many Requests` with `Retry-After`. Authenticated requests are keyed by verified member/auth ID; unauthenticated requests key by socket remote address (ignoring spoofable `X-Forwarded-For` headers).
- **Zero Synthetic Production Records:** Production PostgreSQL tables contain zero synthetic test records and zero active reviewer privileges (`0` rows in `professional_reviewers`).
- **Repository Hygiene:** No secrets, credentials, private keys, or database exports are committed in tracked files or Git history. The GitHub repository remains private until explicitly authorized.

---

## Local Setup & Commands

```bash
# Install workspace dependencies
pnpm install

# Regenerate OpenAPI Zod schemas and React Query hooks after editing lib/api-spec/openapi.yaml
pnpm --filter @workspace/api-spec run codegen

# Push Drizzle schema to PostgreSQL (development)
pnpm --filter @workspace/db run push

# Full workspace TypeScript check
pnpm run typecheck

# Production builds (API server and frontend)
pnpm --filter @workspace/api-server run build
PORT=18284 BASE_PATH=/ pnpm --filter @workspace/khayr-circle run build

# Run API server and frontend in development
pnpm --filter @workspace/api-server run dev
pnpm --filter @workspace/khayr-circle run dev
```

### Required Environment Variables (Names Only)

- `DATABASE_URL` — PostgreSQL connection string
- `CLERK_PUBLISHABLE_KEY` — Clerk server publishable key
- `CLERK_SECRET_KEY` — Clerk server secret key
- `VITE_CLERK_PUBLISHABLE_KEY` — Clerk frontend publishable key
- `VITE_CLERK_PROXY_URL` — Optional Clerk proxy URL
- `SESSION_SECRET` — Application session secret
- `PORT` — Service port
- `BASE_PATH` — Base path for frontend builds (e.g. `/`)
- `NODE_ENV` — `development` or `production`
- `COMPETITION_PREVIEW_MODE` — `"true"` or `"false"` (fails safely to `"true"` in production if missing or invalid)
- `PREVIEW_ALLOWED_EMAILS` — Optional comma-separated list of authorized isolated test account emails when Competition Preview Mode is enabled

---

## Automated Testing (96 Tests)

### Backend Validation, Integration & Release-Readiness Suites (68 tests)

```bash
pnpm --filter @workspace/api-server run test:member-validation
pnpm --filter @workspace/api-server run test:support
pnpm --filter @workspace/api-server run test:pledges
pnpm --filter @workspace/api-server run test:circles
pnpm --filter @workspace/api-server run test:professionals
pnpm --filter @workspace/api-server run test:table
pnpm --filter @workspace/api-server run test:organizations
pnpm --filter @workspace/api-server run test:admin
pnpm --filter @workspace/api-server run test:release
```

### Local Demo Isolation, Contextual Workflow & Public Entry Suites (28 tests)

Located in `artifacts/khayr-circle/src/demo/__tests__/`:
- `contextual-workflows.test.ts` (17 tests): subtype-aware coordination, activity-specific request labels, single-slot vs. multi-quantity limits, calendar/DST accuracy, professional verification boundaries, Care Circle & Community Table permissions, recurring-only new pledges, adult-only Care Circle scenarios, and fail-closed transport.
- `demo-isolation.test.ts` (4 tests): zero network fetch calls, zero auth token reads, fail-closed unimplemented endpoints, session epoch guards, and storage resilience.
- `demo-phase12c.test.ts` (3 tests): end-to-end support lifecycle, recurring pledge capacity & Impact sync, duplicate prevention, and privacy thresholds.
- `public-entry-routing.test.ts` (4 tests): direct public homepage rendering without signed-in redirect, ungated `/demo/sign-in` entry, `MemberError` home/demo recovery actions, and Competition Preview Mode error detection.

---

## Known Limitations & Future Barrie Pilot Requirements

### Implemented Today vs. Future Plans

- **Implemented today:** All core member workflows, contextual coordination, atomic capacity management, recurring pledges, Care Circles, Professional Giving safeguards, Community Table pilot controls, Partner Organization portal, privacy-preserving Community Impact, denied-by-default Governance/Safeguarding, Competition Preview Mode, and both zero-registration demo experiences.
- **Not yet implemented (planned for post-competition pilot):**
  - **Real-time messaging / push notifications:** Private match messages and status updates currently refresh on page reload or manual Refresh.
  - **End-to-end encryption:** Private messages and coordination notes are protected by HTTPS and server-side authorization checks, not E2EE.
  - **Distributed rate limiting:** Current in-memory rate limits reset on restart and apply per instance; multi-instance production scale requires a shared store (e.g. Redis/PostgreSQL).
  - **Automated account erasure & email delivery:** Account deletion requests are recorded and active commitments surfaced cleanly, with final erasure handled administratively; Care Circle and organization invitation emails require transactional email integration for live pilot use.

### Required Before Launching a Real Barrie Community Pilot

1. Complete formal legal review of the Privacy Policy and Terms of Use and configure a founder-approved public contact address.
2. Switch Clerk authentication from development keys to production keys and configure custom domain / DNS.
3. Provision automated production PostgreSQL backups, monitoring, and safeguarding response SLAs.
4. Assign designated human platform reviewers via `professional_reviewers` (never test or public accounts) and set `COMPETITION_PREVIEW_MODE=false` when opening real community onboarding.
