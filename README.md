# KhayrCircle

**Goodness grows together.**
*Different lives. Different struggles. One shared community.*
*Give quietly. Receive with dignity. Care collectively.*
*Anonymous to the public. Accountable to the platform.*

KhayrCircle is a nonprofit community care initiative in development, prepared as a secure competition preview for the **BuildGood Ramadan Global Buildathon**, with an initial real-world community pilot planned for **Barrie, Ontario** (expanding later across the Greater Toronto Area).

---

## Architecture Overview

KhayrCircle is built as a TypeScript pnpm monorepo:

- **Frontend (`artifacts/khayr-circle`):** React 19, Vite, Wouter, TanStack React Query, Clerk React, Playfair Display + Manrope typography, and the KhayrCircle Forest Emerald (`#092E25`), Champagne Gold (`#D4B77D`), Warm Ivory (`#F8F5ED`), and Obsidian (`#171C19`) design system.
- **API Server (`artifacts/api-server`):** Express 5, TypeScript, Zod request/response validation, Clerk server authentication (`@clerk/express`), Pino structured logging, server-enforced Competition Preview Mode, and scoped in-memory rate limiting.
- **Database (`lib/db`):** PostgreSQL with Drizzle ORM.
- **Contract-First API (`lib/api-spec`, `lib/api-zod`, `lib/api-client-react`):** OpenAPI 3.1 specification with Orval-generated Zod validators and React Query hooks.

---

## Implemented Modules

1. **Member Onboarding & Private Profile (`/onboarding`, `/dashboard`, `/settings`):** Single private account per member (no public profiles), verified email enforcement, privacy/guidelines acknowledgement, active commitment tracking, and account deletion request workflow.
2. **Practical Support & Mutual Fulfilment (`/explore`, `/activity`, `/support/*`, `/matches/*`):** Anonymous offers and requests, atomic quantity reservations, mutual plan agreement, private match messaging, and two-party fulfilment confirmation. Cash, gift cards, and e-transfers are prohibited.
3. **Khayr Pledges (`/pledges`):** One-time, weekly, and monthly recurring generosity with automatic anchored period renewal, separate period capacity, pause/resume/discontinue controls, and zero donor rankings or leaderboards.
4. **Care Circles (`/circles`):** Private, consent-based sustained care circles with revocable beneficiary consent, hashed single-use invitations, rolling task schedules, cross-circle conflict protection, and strict isolation from organizations and administrators.
5. **Professional Giving (`/professionals`):** Complimentary mentorship, workshops, and manually verified regulated professional connections whose actual regulated services occur strictly through external professional practices (no clinical records stored).
6. **Community Table (`/table`):** Adults-only pilot shared meals and community gatherings at reviewed public venues, with host approval, dietary notes, Eastern-time deadlines, and venue address reveal only to confirmed guests.
7. **Partner & Organization Portal (`/organizations`):** Independent review for mosques, charities, nonprofits, community organizations, and local businesses; scoped team roles, volunteer tasks, and organizational contributions without exposing beneficiary identities or granting platform admin rights.
8. **Community Impact (`/impact`):** Honest, separated measurement units with server-side small-count privacy suppression (counts of 1 or 2 returned as `"fewer than 3"` including for Barrie, plus complementary anti-reconstruction suppression on platform totals) and zero fabricated volunteer hours.
9. **Administration, Safeguarding & Audit (`/admin`):** Denied-by-default reviewer access (`professional_reviewers`), forward-only safeguarding report transitions, self-review locks, commitment-preserving account restrictions, and an immutable administrative audit trail.
10. **Public Judge Guided Tour (`/demo`) & Public Informational Pages (`/privacy`, `/terms`, `/about`):** Zero-registration interactive walkthrough of six fictional community and governance stories in isolated local state, plus preliminary competition-preview Privacy Policy, Terms of Use, and About/Contact pages.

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

## Testing

Run all automated backend validation, integration, and release-readiness test suites:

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

---

## Competition Preview Mode & Rate Limiting

- **Competition Preview Mode:** Controlled server-side via `COMPETITION_PREVIEW_MODE`. When active (and by fail-safe default in `NODE_ENV=production` if unset or invalid), public visitors can browse `/`, `/demo`, `/privacy`, `/terms`, and `/about` without signing in, while unrestricted public onboarding and mutating community API calls return `403 COMPETITION_PREVIEW_ACTIVE` unless the verified account email is explicitly listed in `PREVIEW_ALLOWED_EMAILS`.
- **Rate Limiting:** Scoped in-memory rate limits protect onboarding, offer/request creation, reservations/matching, private messaging, invitations, applications, safeguarding reports, administrative mutations, and deletion requests, returning `429 Too Many Requests` with `Retry-After`. Authenticated requests are keyed by verified member/auth ID; unauthenticated requests key by socket remote address (ignoring spoofable `X-Forwarded-For` headers).
- **Known Limitation of In-Memory Rate Limiting:** Counters reset on server restart and are not shared across multiple horizontal deployment instances (for multi-instance scale after the Barrie pilot, a shared store such as Redis/PostgreSQL would be needed).

---

## Privacy, Safeguarding & Known Limitations

- Private messages and coordination notes are protected by HTTPS and server-side authorization checks, but are **not end-to-end encrypted**.
- Account deletion requests are recorded and active commitments are surfaced cleanly, but final erasure and safe commitment handover are currently manual administrative steps.
- Administrator access is denied by default (`0` active reviewers in `professional_reviewers`). Never grant reviewer access to test or public accounts.
- **Before launching a real Barrie community pilot:** complete formal legal review of the Privacy Policy and Terms of Use, configure a founder-approved public contact address, switch Clerk to production keys, establish safeguarding response SLAs, and provision production PostgreSQL backups.
