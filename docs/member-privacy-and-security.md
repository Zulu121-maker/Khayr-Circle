# Member privacy and security

## Scope and identity

KhayrCircle uses Replit-managed Clerk for registration, email verification, sign-in and browser sessions. Passwords are handled by the identity provider and never stored in the application database. The public landing page remains accessible without an account; signed-in members are directed to their private dashboard or onboarding.

The development and production identity stores are separate. A development account does not automatically become a production account. This phase does not publish the application or change production data.

## Private application data

The `members` table stores the authentication identity reference, verified email, full name, city, optional interests and preferred ways of contributing, acknowledgement version and timestamps, onboarding completion time, and creation/update times. A unique identity constraint prevents duplicate profiles. `member_activity` records real account creation, onboarding and profile-update events, linked to the member.

No permanent donor/recipient role, home-address profile field, financial/health/immigration questionnaire, payment data or public member directory is created. A single member can both give and receive. Optional preferences and support summaries must not contain sensitive personal information.

Member profiles are private to the authenticated account. Phase 3 adds anonymous support listings visible only to signed-in, onboarded members after the author explicitly agrees to share their summary. There is no public member-data endpoint, recipient directory or member administrative directory. Authorized project operators and the infrastructure providers can access stored data through their operational systems; privacy does not imply anonymity from the platform.

Email is derived from the verified identity provider, not accepted from profile submissions. It is displayed read-only. Changing an account's email, deleting accounts, exports and retention automation are not provided by the Phase 2 member settings UI.

## Onboarding acknowledgements

Onboarding requires two explicit, initially unchecked acknowledgements. The UI discloses that account/profile information is stored privately to operate membership, that optional preferences can be edited, and that personal information must not be posted publicly. Community guidelines require dignity, respect, truthful participation, consent, and protection of others' privacy. These are concise membership disclosures, not a claim that a complete legal policy has been commissioned or approved.

The initial record uses acknowledgement version `member-guidelines-1`. Both timestamps and the completed profile are saved atomically; replaying completed onboarding cannot overwrite the original acknowledgements. Future material wording changes must use a new version and an explicit acknowledgement flow rather than silently overwriting consent.

## API and authorization

- `GET /api/member/me`: authenticated private profile, with just-in-time creation from a verified identity.
- `PUT /api/member/onboarding`: authenticated onboarding and acknowledgements.
- `PATCH /api/member/me`: authenticated profile edits after onboarding.
- `GET /api/member/dashboard`: authenticated profile and that member's real recent activity after onboarding.

Every member route verifies the provider session on the server. Ownership is taken from that verified identity, never from client-supplied IDs, email, query parameters or roles. There are no routes to list other members or retrieve arbitrary member IDs. Input/output schemas are generated from the OpenAPI contract; database operations are parameterized through Drizzle.

Member and support responses use `Cache-Control: private, no-store`. Browser requests use same-origin session cookies without manual bearer-token storage. Cross-site writes are rejected, JSON is required for operations with request bodies, request bodies are bounded, and the API does not grant cross-origin member reads. Body-less withdrawal requests still receive the same origin check. Logs omit query strings, authentication headers, cookies and profile/message bodies. Unexpected server errors return generic messages.

## Phase 3 support data and consent

- Listings store a platform-only owner reference; offer/request kind; category, title, description and city; quantity/capacity counters; availability text/date bounds and optional offer expiry; status; sharing-consent timestamp and creation/update times.
- Sharing consent is initially unchecked for both creation and editing. It discloses exactly which summary fields will be shown to signed-in members. Listings must not include names, email, phone, addresses, financial circumstances, medical or immigration details. Basic server-side checks reject contact patterns, the author's full name, monetary solicitation and unverified regulated-service/credential claims. These checks are not a complete identity detector or a substitute for responsible participation and moderation. Free text cannot be guaranteed free of personal information.
- Anonymous listing responses explicitly omit owner/account IDs, names and emails. A city is not a precise location. No profile/contact field is automatically copied into a match, even after consent.
- Matches store participant/listing references privately, reserved quantity, status, both members' consent and completion states, and private plan/agreement data. The initiator agrees when expressing interest; only the target listing owner can accept. Coordination is unavailable before acceptance. An optional paired listing must belong to the initiator, have the opposite kind, same category and compatible dates.
- Only those two participants can read the match or its private messages/plan. They voluntarily share only the minimum necessary coordination information after agreement. Messages are stored as plain text, rendered as text, and do not leave the application through email, SMS or messaging services. This is access-controlled private coordination, not end-to-end encryption.
- Reports store a platform-only reporter reference, listing, reason, optional details and timestamp. They are not shown to the reported member or community and do not automatically hide a listing. Operators must review them manually through controlled database access; there is no moderation dashboard, urgent-response service or automatic notification.
- Real support events are added to each involved member's private activity. Fictional examples are static, read-only demonstration records without real counterpart accounts or reservable listing IDs. They never contribute to member counts or activity.

Existing member acknowledgement records are preserved. Listing-sharing consent and match/plan consent are separate, explicit actions rather than silent extensions of onboarding consent.

## Matching, capacity and fulfilment integrity

All support changes run in database transactions under a transaction-scoped advisory lock. This intentionally serializes initial-community writes across API instances, avoiding process-local race protection and multi-listing cancellation deadlocks. Database checks enforce positive quantity and valid capacity counters, and partial unique indexes disallow duplicate active reservations for the same member/listing or paired listings. This is a small-community throughput tradeoff, not a high-volume allocation engine.

Remaining quantity equals total minus reserved minus fulfilled quantity. Pending and Matched commitments reserve capacity on both linked listings. State changes and capacity changes commit together. Cancellation/withdrawal releases unfinished capacity once; completed support remains consumed. The server derives identity from the session, verifies ownership/participation and refuses unsupported transitions or edits that would alter reserved or partly fulfilled commitments.

Open, Pending, Matched, Fulfilled and Cancelled are persisted workflow states. A partly reserved listing can still have available quantity. Ended/expired listings are excluded from new interest and matching without pretending that an expiry is a fulfilment. Already agreed matches remain participant-accessible for cancellation or completion; expired pending commitments cannot be newly accepted.

The initial matching rules compare normalized city names, category, overlapping date ranges and remaining quantity. Same-city matches rank first and Barrie receives additional priority. Availability prose is for people to coordinate, not a promise of semantic schedule matching; no geocoding, travel-distance calculation, AI or automatic matching is used.

The supporting participant is responsible for fulfilment. Either participant can propose a method, scheduled date/time and minimal private notes. Saving/changing a plan records the author's agreement and resets the other member's agreement. Both must agree before either can confirm completion; only both completion confirmations change the match to Fulfilled. Pickup, volunteer/provider delivery, externally arranged courier, appointment and virtual plans do not imply an integrated delivery or verification service.

Operational limits: pending reservations do not auto-expire or automatically reassign; participants must cancel or withdraw ordinary listings to release them. Pledge reservations are cancelled explicitly in their matches, not by withdrawing their period listing. Message updates require Refresh and the detail view returns the first 300 messages. There are no push notifications, external messaging, ratings, donor rankings or financial transfers. Professional expertise is explicitly unverified and limited to non-regulated practical support until an appropriate verification workflow exists. Reporting/pattern checks are basic safeguards, not production moderation readiness. Account deletion, retention automation and exports are still not in the member UI; operator retention/access policies are needed before a public launch.

## Phase 4 Khayr Pledges

Pledges store the platform-only owner reference, anonymous title/description, existing support category, contributor type (individual/business/professional), city, quantity/unit, frequency and anchored dates, availability, optional reasonable eligibility criteria, a private anonymity preference, consent timestamp, status and renewal cursor. Unique period records link each pledge/start day to one ordinary support listing. Period listings snapshot the terms and retain their own reservations, messages, plans and fulfilment history.

The anonymity preference starts enabled. Turning it off records a preference only; it does **not** publish a profile, business name, email or contact details in this phase. The form states that limit explicitly. Contributor types are descriptive, not verification badges. Real regulated services and credential claims are rejected server-side even if miscategorised; the healthcare demonstration is static, illustrative and never backed by a reservable listing.

Eligibility must describe reasonable practical fit without requesting sensitive circumstances or documentary proof. Contact-pattern and sensitive-proof checks are basic safeguards, not comprehensive moderation. Relevant criteria appear during matching, and a separate unchecked confirmation is required server-side before reserving capacity on either a target or a paired source pledge listing. The owner still must accept. No automated inference of health, income, immigration, insurance or other sensitive eligibility is performed. Confirmed eligibility is recorded as a timestamp with the match, not as documents or an intake questionnaire.

### Calendar and renewal rules

- Calendar periods use `America/Toronto` dates. Weekly periods repeat every seven days from the start date. Monthly periods retain the original day-of-month, clamp to a shorter month's last day, then return to the original anchor (January 31 → February 28/29 → March 31). Ends are inclusive and truncated by the optional overall end date.
- A one-time pledge creates one period, with no renewal. Without an end date it remains open until fully fulfilled or explicitly discontinued. A future first period is visible to its owner but not bookable before its start.
- The API runs idempotent renewal at startup and every 60 seconds while active. Explore, activity, pledge reads and interest attempts also catch up. No paid scheduler, new infrastructure service, startup schema DDL or external messaging is used. The process cannot execute while stopped/asleep; due periods are caught up when it runs again. These are calendar-day periods, not exact-time appointments or a guarantee of midnight notifications.
- Period generation, reservation and management use the same transaction-scoped database lock. A unique `(pledge, period start)` index and transactional listing+period insertion prevent duplicate/orphan capacity. New periods start with their configured quantity, never unused prior quantity; old reservations and fulfilment counters are not reset.
- Catch-up is bounded to 120 due periods per pledge per run, with the cursor committed for the next tick/request. A long outage does not prematurely mark a bounded pledge completed before its due periods are caught up. Tests injecting future dates always scope generation to their own fixture ID.

### Management and history safeguards

Pause and discontinue immediately stop **new** interest in all linked period listings and stop renewals. They do not change match status, reserved quantity, private coordination, plan agreement or completion records. Pending reservations can still be mutually accepted within their original date window. Existing commitments must be honoured or cancelled explicitly in their match. Resuming reuses the current period if it exists, with its actual remaining quantity, and skips entirely paused intervals. Discontinuing is irreversible; a new pledge is needed to start again.

Start date, frequency and unit are immutable after creation to keep anchors and historical totals consistent. Other edits update future templates and any unstarted/unreserved period, but never current recurring periods, historical commitments or held quantities. An unreserved one-time period can be updated; a one-time pledge with commitments cannot. Direct support edit/withdraw operations reject pledge-backed listings, preventing accidental cancellation of multiple commitments. Expired/fulfilled/paused/discontinued capacity cannot be newly reserved.

My Khayr Pledges is owner-only. The totals are personal: available is currently bookable capacity, while reserved and fulfilled include historical periods; individual rows retain unused capacity as history rather than suggesting it carries forward. There are no public contribution totals, competitive giving, badges or rankings. Fictional pledge examples are separate read-only data, never member accounts, live offers or personal activity. Community Table, the full partner portal, professional verification, payments, endowments and Waqf are not enabled.

## Phase 5 Care Circles

### Consent and scoped authorization

Care Circles are private database entities, never community listings or public search results. Every circle endpoint requires an authenticated, onboarded member; writes require same-origin JSON. Every read and write rechecks circle membership and operation-specific permissions on the server. Removed contributors receive a generic 404, including for known circle/task IDs. Responses are private/no-store. No account-wide coordinator/admin role, member directory or automatic mosque/charity privilege is introduced: per-circle membership and explicit coordinator designation leave room for a separately verified organizational coordinator later.

The creator is initially designated coordinator. For self-requested circles, the unchecked consent box records the adult beneficiary's agreement and activates the circle. When proposing for another adult, the creator confirms permission to propose; the beneficiary's account is not attached and the circle remains inactive until that adult accepts a recipient-bound invitation with explicit consent. Before acceptance, the invitation preview exposes only role, city, expiry and a generic consent/safety notice—not circle name, description, other participants or hardship. Declining a beneficiary invitation closes the proposal. The beneficiary alone may authorize a replacement coordinator; acceptance changes authority and demotes the previous coordinator without making roles global.

Circle data includes private name/city/practical description/categories, duration/end date, creator/coordinator/consenting-beneficiary references, consent/withdrawal times, memberships and participation-end timestamps, invitations, task templates/dated occurrences/volunteers, scoped messages and private reports. There are no diagnosis, medical/immigration/financial record or proof-upload fields. Guidance and rule-based text checks reject common sensitive-record and regulated-service terms. Free text and keyword checks cannot guarantee that members never enter sensitive information; operational moderation and a retention/deletion policy remain necessary before public rollout.

### Invitation security

Invitations use 32 cryptographically random bytes, stored only as a SHA-256 token hash; recipient email is stored as a normalized email hash. Links expire after seven days, are single-use, can be revoked, and are invalidated when reissued to the same recipient/role. Acceptance and membership changes share the support transaction lock, preventing replay races. Removal/leave revokes known unused recipient links, and participation-end timestamps also prevent reuse of any older invitation. A genuinely new invitation can explicitly restore participation.

Preview and response independently verify the current primary verified Clerk email rather than trusting an old member-profile email. Raw tokens travel in a URL fragment and JSON POST body, not a route, query string, log or persistent browser storage. The signed-out invitation page opens sign-in/setup separately so the fragment is never embedded in an authentication redirect parameter. The signed-in, onboarded page removes the fragment before previewing. Token-bearing mutation state has zero garbage-collection retention after unmount. The sender sees the copy-once link only in transient state and must share it privately; no email delivery or notification service was added. Losing/reloading the link requires reopening it or issuing a fresh invitation.

### Contributor visibility and coordination

Beneficiaries and the designated coordinator see the private overview and task history. Contributors receive a generic circle label, no root description/categories, only their own and coordinator role labels, minimal upcoming unassigned needs, and their assigned tasks. Task descriptions become visible only after assignment acceptance. Responses never include profile names, emails, auth IDs or global member IDs; membership IDs are scoped references, not public identities.

Contributors can volunteer but cannot approve or self-assign. Coordinator proposals require the invited contributor's explicit acceptance; approval of that person's recorded volunteering already represents both agreements. Only the assigned contributor can start or mark work done, and the coordinator must separately confirm completion. Coordinator/beneficiary group coordination is not exposed to contributors. Contributor messages require an accepted assigned task, and every task-message audience is bound to that specific assignee, so reassignment cannot expose a previous contributor's private conversation. Private logistics can be shared in the authorized thread, but the UI warns against sensitive records.

### Recurrence, scheduling and resource integrity

Task recurrence uses anchored weekly/monthly calendar dates, including month-end clamping, and unique template/date occurrences. Startup and minute ticks generate a rolling 28-day horizon while the API runs; authorized circle reads also refresh it. After downtime, never-generated past care is not backfilled or presented as delivered. Existing past records remain. Each occurrence starts unassigned and needs a separate commitment; stopping recurrence preserves assigned occurrences and cancels only future unassigned ones. Temporary circles default to 30 days; specified end dates are required. Ended/inactive circles do not allow new arrangements.

Scheduling uses dates plus a human-agreed timeframe, not exact time slots. Conflict protection is deliberately conservative: one active assigned care task per contributor per day across circles, also checked against dated accepted support plans. Support-plan edits check care assignments and require a circle-linked reservation to stay on its task date. There is no route optimization, calendar integration, notification delivery, exact-time overlap engine or continuous monitoring.

Resource lookup is coordinator-only and read-only. It filters existing offers and active pledge periods by city/category/date/capacity and, for pledges, matching unit. Ordinary offers without units require human confirmation. Reserving uses the same support transaction, advisory lock, eligibility confirmation and capacity counters as ordinary matches, and atomically links one match to one task. A pending reservation holds quantity, but the provider must accept before coordination; no automatic resource allocation or new fulfilment counter is introduced. Linked tasks derive status from the existing match and cannot bypass its dated plan, mutual agreement and two-party fulfilment. Providers see only the existing anonymous public listing/match, not the circle, beneficiary or private task details, and are not automatically made circle members.

### Leaving, withdrawal, closure and reports

Destructive controls explicitly explain the consequences before submission. Leaving/removing a contributor revokes access, invalidates older links, cancels that person's unfinished assigned tasks and retains necessary history. The coordinator can create replacement care tasks; there is no silent reassignment. Beneficiary withdrawal or explicit circle closure cancels unfinished tasks and linked pending/confirmed support matches, releases unfinished quantities through the existing ledger, stops recurrence, revokes unused invitations and contributor access, and records generic account activity for affected participants. Fulfilled support and completed tasks are retained. The beneficiary and designated coordinator retain private records and may close/archive; coordinator leave closes the circle unless a replacement was already appointed. Archived circles cannot be reopened in this phase.

Reports are private records for manual platform review. Reporting does not itself remove participants or dispatch a moderator. There is no moderation portal, real-time emergency response, medical monitoring, professional-care substitution or clinical verification. Regulated services and credential claims are blocked at support creation/booking regardless of category, including older misclassified listings; this remains a conservative keyword safeguard, not semantic verification.

The three demonstration scenarios are visibly fictional and interactive only in local React state. They do not seed beneficiary accounts, reserve offers/pledges, send invitations or change real circle/task records.

## Honest future features

The community table and notifications remain inactive and clearly marked Coming soon. Dashboard support, pledge and circle counts/activity come only from the member's authorized real records. Full Professional Giving and partner-portal modules remain outside this phase.

## Verification boundaries

Type checks, unauthenticated API checks, focused database tests and bounded browser journeys verify development behavior. Managed test authentication may create a unique test identity without sending an email; that is not proof of real inbox delivery, third-party OAuth configuration or production readiness. Tests must use synthetic members only, never message real members, make payments or publish the application.

### Phase 2 development verification — 2026-12-07

- Workspace typecheck and frontend production build passed. The build emitted a non-blocking source-map warning for the existing tooltip component.
- Four automated regression tests passed: valid optional preferences, mandatory acknowledgements, input limits, and rejection of client-controlled identity/role fields.
- All four member API operations rejected anonymous requests with 401. An invalid session could not access the profile. Private responses were not publicly cacheable and did not grant cross-origin access.
- The browser journey provisioned a unique synthetic test identity through the managed testing mechanism. It verified onboarding, pre-onboarding dashboard denial, real account activity, profile saves and reload persistence, logout, same-account re-entry, and protected routes.
- Authenticated browser checks confirmed identity/email injection could not change account ownership, false acknowledgement was rejected, and non-JSON profile writes returned 415.
- Desktop and mobile dashboard/settings navigation and layouts were checked. The pass found a mobile authentication-card overflow and stale onboarding validation messages. The card constraint and live error display were corrected; mobile sign-in and sign-up screenshots and a subsequent typecheck/build confirmed the fixes by cheaper checks rather than repeating the full journey.
- The test ended signed out. A synthetic member record may remain in development; production data was not touched.

The provider's registration/sign-in forms were visually checked but not submitted during the managed test pass. Real password verification, verification-email delivery, third-party Google sign-in and a published production environment were not exercised.

### Phase 3 development verification — 2026-12-07

- Eight support database integration tests and the four existing member-validation regressions passed. Support checks covered offer/request creation and ownership, anonymous outputs and prohibited content, date/category/city matching, simultaneous claims, duplicate and reciprocal-pair protection, unauthorized private access, cancellation/withdrawal capacity release, plan re-agreement and both-party fulfilment.
- Workspace typecheck, API build/startup and frontend production build passed. The frontend build retained a non-blocking tooltip source-map warning and reported a bundle-size advisory.
- Anonymous listing, activity, match and demonstration API requests returned 401.
- One browser journey with two unique synthetic members passed onboarding, offer creation/editing, request creation, Explore, private reporting, paired interest, locked pending coordination, owner acceptance, private plan/message, plan agreement, independent completion confirmations, actual counts and withdrawal of the remaining quantity.
- Seven fictional examples were labelled, read-only and separate from member counts. The public landing screenshot preserved the approved design. The signed-in desktop journey and a 390px dashboard/navigation layout were checked; the new Explore and match screens were not separately rendered at mobile width during this pass.
- The browser test's two synthetic members and their linked listing/match/message/report fixtures were removed using both exact fixture IDs and synthetic email checks. Database integration tests likewise removed only their own unique fixtures. Existing member data and production data were not changed.

These checks establish development behavior, not production moderation, professional verification, physical delivery, identity verification beyond the configured provider, real email delivery or publication readiness.

### Phase 4 development verification — 2026-12-07

- Ten pledge tests passed: creation of all three frequencies, monthly short-month/leap-year anchors, weekly/monthly renewal, retries and duplicate prevention, no carry-forward, historical reservations, partial/full concurrent claims, cancellation, pause/resume/discontinue, future-only edits, eligibility, ownership and two-party fulfilment. Clock-based renewal tests advanced only their own pledge IDs, including a multi-batch long-outage case.
- All eight existing support integration tests and four member-input regressions passed. Workspace typecheck, API build/startup and frontend production build passed. The existing non-blocking tooltip source-map and bundle-size advisories remain.
- Anonymous pledge-list, pledge-detail and pledge-demonstration requests returned 401.
- One two-member browser journey passed weekly creation, default privacy/consent states, future quantity edits that retained the current period's capacity, anonymous Explore discovery, required criteria confirmation, interest, acceptance, pause without cancelling a match, messaging while paused, resume without refilling, plan agreement, both completion confirmations and discontinuation with history retained.
- The five fictional pledge examples were separate from real totals, with no booking controls; the healthcare example was explicitly unavailable. The public landing screenshot preserved the approved design.
- At 390px, the new pledge form/detail, support listing and match view had no horizontal overflow; the mobile navigation opened and navigated to Explore. Explore's mobile check used its empty state after discontinuation, while populated discovery was checked on desktop. Desktop pledge and match views also passed overflow checks.
- Both synthetic browser members signed out, then their records and linked pledge/period/listing/match/message fixtures were removed using exact fixture IDs plus synthetic email checks. Database tests removed only their own members and linked fixtures. Existing member and production data were not changed.

Renewal over future weeks/months was verified with scoped simulated calendar dates, not by waiting for real calendar periods. Eligibility remains explicit human confirmation and acceptance, not automated means testing. Keyword safeguards can reject innocent mentions of prohibited terms and are not comprehensive moderation. No application publication or paid service was introduced.

### Phase 5 development verification — 2026-12-07

- All 34 automated tests passed: twelve Care Circle integration tests, eight support integration tests, ten pledge tests and four member-input regressions. The circle tests use synthetic members and verify self/proposed consent, recipient-bound single-use/expiry/reissue protection, scoped roles and coordinator replacement, unique recurring dates, concurrent approval, cross-circle date conflicts, assignment acceptance, assignee-bound messages, shared pledge/match capacity, paused/incompatible resources, regulated-service guards, cancellation, removal, withdrawal and closure. Simulated future dates are scoped to the test's own circles; tests remove only their own members and linked fixtures.
- Workspace typecheck, API compilation/startup and frontend production build passed. The frontend retains non-blocking source-map and bundle-size advisories. Both workflows restarted successfully; no paid service, dependency installation, infrastructure replacement or publication was introduced.
- Unauthenticated circle list/detail/resource and invitation-preview requests returned 401. The existing Clerk sign-in, member onboarding, same-origin write protection and no-store responses remain in place. Browser participants used synthetic verified-email Clerk test accounts; no unsupported claims override was added.
- A three-member browser journey passed coordinator proposal, inactive-before-consent behavior, minimal invitation preview, beneficiary acceptance, weekly task creation, contributor invitation/acceptance, limited contributor views, volunteering/approval, private assigned-task messaging, contributor completion followed by coordinator confirmation, beneficiary withdrawal and immediate server-side contributor access denial. Closure retained the completed occurrence and cancelled the remaining unfinished occurrences.
- Desktop task/overview/schedule views and 390px overview/schedule/membership/navigation checks had no document overflow. The tab strip scrolls horizontally by design. Signed-in desktop/mobile screenshots were inspected. The public landing screenshot retained the approved identity and dining photograph.
- Browser verification found an external native-select wrapper re-parenting a demo dropdown, which broke removal of an unkeyed control fragment. A real React-owned control container resolved it. The same browser rechecked family Volunteer/Complete/Reset and dropdown assignment plus elder/student interactions with the wrapper still present: no error boundary, page error or removal mismatch remained. Demo actions made no circle/support fetch/XHR writes. Mobile demo verification covered load/layout/overflow at 390px; interactions were exercised on desktop, not repeated on mobile.
- All three browser members signed out before cleanup. Their exact synthetic member IDs and emails were matched together before deleting their member records and cascaded circle/task/invitation/message fixtures. Existing member and production data were not changed.

These are development functional checks, not a comprehensive penetration test, professional verification, guaranteed physical delivery, real-time moderation or an always-on care service. Calendar renewal is tested with simulated dates rather than elapsed real weeks/months. Manual link sharing, the rolling schedule horizon, conservative daily conflict policy and operational moderation/retention limits remain as described above.
