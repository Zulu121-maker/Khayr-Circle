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

Operational limits: pending reservations do not auto-expire or automatically reassign; participants must cancel or withdraw to release them. Message updates require Refresh and the detail view returns the first 300 messages. There are no push notifications, external messaging, ratings, donor rankings or financial transfers. Professional expertise is explicitly unverified and limited to non-regulated practical support until an appropriate verification workflow exists. Reporting/pattern checks are basic safeguards, not production moderation readiness. Account deletion, retention automation and exports are still not in the member UI; operator retention/access policies are needed before a public launch.

## Honest future features

Pledges, care circles, the community table and notifications remain inactive and clearly marked Coming soon. Dashboard support counts and activity come only from actual member-owned records and matches.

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
