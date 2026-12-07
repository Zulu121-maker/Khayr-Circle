# Member privacy and security — Phase 2

## Scope and identity

KhayrCircle uses Replit-managed Clerk for registration, email verification, sign-in and browser sessions. Passwords are handled by the identity provider and never stored in the application database. The public landing page remains accessible without an account; signed-in members are directed to their private dashboard or onboarding.

The development and production identity stores are separate. A development account does not automatically become a production account. This phase does not publish the application or change production data.

## Private application data

The `members` table stores the authentication identity reference, verified email, full name, city, optional interests and preferred ways of contributing, acknowledgement version and timestamps, onboarding completion time, and creation/update times. A unique identity constraint prevents duplicate profiles. `member_activity` records real account creation, onboarding and profile-update events, linked to the member.

No donor/recipient role, home address, financial circumstances, health information, private support story, payment data or public member directory is collected or created in this phase. A single member can both give and receive. Optional interests should not include sensitive personal information.

Member data is private to the authenticated account in the application. There is no public member-data endpoint, recipient listing or administrative directory. Authorized project operators and the infrastructure providers can access stored data through their operational systems; privacy does not imply anonymity from the platform.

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

Member responses use `Cache-Control: private, no-store`. Browser requests use same-origin session cookies without manual bearer-token storage. Cross-site writes are rejected, JSON content is required, request bodies are bounded, and the API does not grant cross-origin member reads. Logs omit query strings, authentication headers, cookies and profile bodies. Unexpected server errors return generic messages.

## Honest future features

Support, pledges, care circles, the community table and notifications are not active workflows. The dashboard marks them coming soon and does not fabricate requests, matches, counts or notifications. Activity is limited to actual private account events.

## Verification boundaries

Type checks, unauthenticated API checks and a single browser member-journey pass are used to verify this phase. Managed test authentication may create a unique test identity without sending an email; that is not proof of real inbox delivery, third-party OAuth configuration or production readiness. No live messages, payments or publication should be triggered by testing.

### Development verification — 2026-12-07

- Workspace typecheck and frontend production build passed. The build emitted a non-blocking source-map warning for the existing tooltip component.
- Four automated regression tests passed: valid optional preferences, mandatory acknowledgements, input limits, and rejection of client-controlled identity/role fields.
- All four member API operations rejected anonymous requests with 401. An invalid session could not access the profile. Private responses were not publicly cacheable and did not grant cross-origin access.
- The browser journey provisioned a unique synthetic test identity through the managed testing mechanism. It verified onboarding, pre-onboarding dashboard denial, real account activity, profile saves and reload persistence, logout, same-account re-entry, and protected routes.
- Authenticated browser checks confirmed identity/email injection could not change account ownership, false acknowledgement was rejected, and non-JSON profile writes returned 415.
- Desktop and mobile dashboard/settings navigation and layouts were checked. The pass found a mobile authentication-card overflow and stale onboarding validation messages. The card constraint and live error display were corrected; mobile sign-in and sign-up screenshots and a subsequent typecheck/build confirmed the fixes by cheaper checks rather than repeating the full journey.
- The test ended signed out. A synthetic member record may remain in development; production data was not touched.

The provider's registration/sign-in forms were visually checked but not submitted during the managed test pass. Real password verification, verification-email delivery, third-party Google sign-in and a published production environment were not exercised.
