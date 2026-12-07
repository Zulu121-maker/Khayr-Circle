# KhayrCircle

KhayrCircle is a community care and coordination platform connecting people in the Greater Toronto Area and Barrie to practical support. It is rooted in the principles “Give quietly. Receive with dignity. Care collectively.” and is welcoming to everyone.

## Permanent product requirements

- One member account can give, receive and volunteer.
- Members may be anonymous to the public, but must be accountable to the platform.
- Never expose recipient identities or sensitive personal information publicly.
- Do not add direct monetary fundraising, payment processing, commissions, advertisements or donor rankings.
- Every future support request must have a complete fulfilment pathway.
- Fulfilment methods may include pickup, volunteer delivery, provider delivery, externally arranged courier delivery, appointments and virtual sessions.
- Every commitment must have a responsible participant, schedule, status, confirmation and a cancellation or reassignment pathway.
- Care Circles require consent and private access.
- Professional services require appropriate verification.
- Religious content must be verified and accurately attributed. Do not invent Quranic verses, Hadiths or religious references.
- Use fictional demonstration data only. Never present fictional scenarios as real people, testimonials, partners or organizations.

## Current scope

The approved public, mobile-responsive landing page is preserved. Membership includes:

- Managed Clerk registration, sign-in, sign-out and persistent browser sessions.
- Private onboarding with full name, verified account email, city, optional interests and contribution preferences, and explicit privacy/community acknowledgements.
- A protected member dashboard, real private account activity, and editable profile settings.
- One account for giving, receiving and volunteering; no donor/recipient classification.

Phase 3 activates **Give & Receive**:

- Anonymous, consented offers and requests in seven practical-support categories, with city, quantity, availability and optional offer expiry. Members can edit uncommitted listings, withdraw unfinished support and manage their own activity.
- Explore available support and community needs. Rule-based matching uses city, category, overlapping dates and remaining quantity, prioritizing same-city/Barrie support. It is not geocoded distance, automatic allocation or AI.
- Quantity is reserved when a member expresses interest. The listing owner must also accept before private coordination opens. Both can cancel; withdrawing a listing cancels its unfinished matches and releases paired quantities.
- A responsible supporting member, private fulfilment method/schedule/notes, agreement from both participants, private messages and separate completion confirmations. A match counts as fulfilled only after both confirm.
- Read-only, clearly labelled fictional matching demonstrations, separate from real listings, accounts and activity.
- Private inappropriate-listing reports for manual operator review. No automated moderation or moderation portal is claimed.

Phase 4 activates **Khayr Pledges**:

- One-time, weekly and monthly practical support, with contributor type, quantity/unit, anchored dates, availability, reasonable criteria and a private anonymity preference enabled by default.
- Each period has its own ordinary support listing and capacity. Explore, mutual acceptance, private coordination and two-party completion use the existing matching system rather than a parallel booking flow.
- My Khayr Pledges shows current/upcoming/past periods, personal contribution history and available/reserved/fulfilled quantities. Five separate fictional examples include a healthcare illustration that cannot be booked.
- Pause/resume/discontinue stop or resume new interest without cancelling held or confirmed matches. Edits affect future/unstarted unreserved periods; unreserved one-time support can be updated. Start date, frequency and unit stay fixed to protect the schedule and comparable history; create another pledge to change them.
- Automatic renewal runs on API startup and every minute while running, with catch-up on relevant reads and reservation attempts. Database transactions and a unique pledge/period-start index make retries safe. No unused capacity carries forward; resuming never refills an existing period or backfills wholly paused intervals.

Phase 5 activates **Care Circles**:

- Private, consent-based circles for oneself or another consenting adult. Proposals remain inactive until the invited beneficiary personally accepts. The creator is the initial designated coordinator; the beneficiary can appoint a replacement by invitation.
- Recipient-bound, seven-day, single-use invitations with copy-once links, hashed tokens, revocation and explicit acceptance. Links are shared manually, not emailed by the app. Circle roles are local to each circle, not account-wide privileges.
- Coordinated one-time, weekly and monthly practical tasks, contributor volunteering and approval, provisional assignments requiring acceptance, upcoming/weekly schedules and two-party completion. Recurrence generates a rolling four-week schedule without duplicate occurrences or automatically repeating assignments.
- Minimal contributor views, assignee-specific private task threads, beneficiary/coordinator coordination, reporting, participant removal, consent withdrawal, closure and archived accountability records.
- Compatible offers and active pledge capacity use the existing reservation, eligibility, mutual acceptance, plan and two-party fulfilment ledger. Prospective resource providers do not automatically join a circle or receive its private details.
- Three interactive fictional scenarios use isolated, temporary browser state, never real member accounts, tasks or resources.

Phase 6 activates **Professional Giving**:

- Existing members keep one account and create one private professional profile. Expertise, practice details, jurisdiction, registration number, optional official registry URL and external delivery arrangements are visible only to the owner and authorized reviewers.
- Manual review has Not submitted, Pending review, Verified, Rejected, Suspended and Expired states. Only server-authorized reviewers can decide; self-verification is forbidden. Regulated bookings require current approval and confirmed external arrangements, not self-reported credentials.
- Anonymous professional offers and one-time/weekly/monthly pledges reuse the existing listings, period capacity, mutual acceptance, matching, private logistics and two-party fulfilment system. Professional support integrates with Explore and Care Circle appointment-connection tasks without exposing circle details.
- Profile edits invalidate prior approval, cancel unfinished linked reservations and pause active professional pledges. Rejection, suspension and expiry also stop affected activity; completed history remains. Reapproval does not automatically resume paused pledges.
- Profession/city filters, current capacity, personal contributions/commitments and distinct credential versus self-declared labels are available from the member dashboard and Explore. Five fictional professional examples and an uninsured-student illustration use isolated browser state, never genuine credentials or bookings.

Phase 7 activates **Community Table**:

- Year-round hospitality uses the headline “There is always room for one more.” Members can discover gatherings by city, Eastern date, type, available adult seats, dietary options and accessibility.
- Individual, restaurant, mosque and community-organization hosts create private applications. Only manually approved hosts at their exact reviewed public/organizational venue can publish bookable gatherings. Private homes are disabled. Organization verification is distinct from pilot host approval and requires separate permission to publish the organization name.
- Gatherings support drafts, safe editing, capacity and registration deadlines. One adult member requests one seat; a request holds capacity but needs host confirmation. Requested, Confirmed, Declined, Cancelled and host-recorded Attended states reuse the existing locked support capacity ledger without creating parallel support matches or fabricating two-party fulfilment.
- My Table includes upcoming/pending/confirmed/past reservations, hosted gatherings and host attendance management. Only a confirmed guest and their host receive necessary names, private venue/arrival details and one-to-one logistics. No public guest list or attendance history is exposed.
- Cancellation, changed terms, host approval changes and unconfirmed-request expiry restore held seats atomically and record private in-app activity notices. There is no email/push delivery. Reapproval does not restore cancelled gatherings.
- Active, consented Care Circle coordinators can privately suggest a gathering. The beneficiary decides independently whether to request a seat; hosts receive no circle identity or circumstances, and suggestions create no reservation.
- Five polished fictional hospitality scenarios run only in local component state. They never seed real hosts, approvals, guest lists, reservations, contributions or activity totals.

Phase 8 activates the **Partner & Organization Portal**:

- Members can privately apply to represent a mosque, charity, nonprofit, community organization or business. Applications start Pending and require independent manual review before any organization operations are enabled.
- Approved organizations support server-enforced Owner, Coordinator and Volunteer roles with explicit recipient-consented team invitations (non-enumerating) and strict cross-organization isolation.
- Owners and coordinators manage public contribution terms for organization-attributed offers, Khayr Pledges and eligible Community Table gatherings through existing atomic capacity and fulfilment workflows, without exposing private beneficiary matches, chats, guest rosters or Care Circle records.
- Organization statistics group actual available, reserved and fulfilled units by kind, unit and fulfilment basis (distinguishing two-party support fulfilment from host-recorded Table attendance and never treating volunteer tasks as fulfilled support).
- Volunteer coordination uses non-case operational tasks with explicit acceptance/claim/completion; cross-organization collaboration requires explicit invitation and mutual acceptance using exact organization IDs without automatic sharing of members, requests or Care Circles.
- Four clearly labelled fictional organization demonstrations run only in local browser state.

Phase 9 activates **Administration, Safeguarding & Impact**:

- **Centralized Administration & Safeguarding Centre (`/admin`)**: protected by server-side reviewer authorization (denied by default, left unconfigured for real accounts). Consolidates Professional, Partner Organization and Community Table Host review queues, aggregate platform statistics, safeguarding reports (Support and Care Circle reports with Pending / Under review / Resolved / Dismissed workflow), non-accusatory activity signals for calm human review, pending account deletion requests and an administrative audit trail.
- **Safeguarding boundaries**: administrators never receive unrestricted access to private member messages, Care Circle tasks or beneficiary records, and cannot decide reports they filed or are involved in, or restrict/suspend their own account. Account restriction/suspension blocks initiating new commitments while preserving existing agreed commitments for safe completion or cancellation.
- **Community Impact Dashboard (`/impact`)**: reports actual completed/active platform records separated strictly by unit and fulfilment basis (meals, groceries/essentials, completed practical support, external professional contributions, completed Care Circle tasks, host-recorded Community Table attendance, active pledges, approved organizations). Highlights Barrie as the initial pilot community, suppresses non-pilot cities below the privacy threshold (<3 combined records), reports zero duration-tracked volunteer hours honestly, and contains no donor rankings or public beneficiary identities.
- **Privacy & Account Deletion (`/settings`)**: members can inspect their account standing, active commitments across all modules, audit-retention policy, and submit or withdraw an account deletion request.
- **Buildathon Demonstration (`/admin/demo`)**: interactive, 100% local-state demonstration accessible to signed-in judges and members without real administrator credentials, covering fictional professional review, organization review, safeguarding resolution and illustrative impact statistics.

**External notifications, payments and public directories remain outside scope.** No payments, ticket sales, commissions, billing, cash transfers, gift cards, endowments, Waqf, donor rankings, public beneficiary directories, public personal identities, telemedicine, consultation tools, paid integrations or external messaging were added. KhayrCircle connects members to external professional services; it does not provide healthcare, legal or financial advice, guarantee competence or handle emergencies.

### Initial review administrators

Reviewer access is **denied by default**. The project owner may configure `KHAYR_PROFESSIONAL_REVIEWER_EMAILS` as a comma-separated list of explicitly trusted existing accounts, then restart the API. In each environment separately, startup resolves exact verified primary Clerk emails and requires completed local member onboarding before granting a database reviewer role. No account is created and no first-user or browser-controlled admin shortcut exists. Development identity/grants do not transfer to production; nothing here publishes the app.

The grant key is retained so subsequent startups do not restore a role revoked by setting that row's `active` field to `false`. These founder-authorized pilot review administrators can review professional credentials, Community Table host applications and Partner & Organization applications; no ordinary host, organization role or Care Circle role confers that access. Administrators cannot decide their own professional credentials, host applications or organizations they own/have represented. There is deliberately no public role-grant endpoint or first-user administrator.

The founder has deferred configuring an initial administrator; no real account is granted access as part of Phase 8. Configure explicit trusted access and retention procedures before public rollout. Reviews require independent human checks for professional credentials, hospitality venues/safeguarding and organization identity/representative authority. Approval is not a competency, venue-safety, governance or service-quality guarantee.

See [member privacy and security](docs/member-privacy-and-security.md) for consent, stored data, authorization, matching integrity and operational limitations. This work does not publish the application or change production data.

## Development

- Run the configured web and API workflows; both are needed for authentication and member pages.
- `pnpm run typecheck` checks the entire workspace.
- `pnpm --filter @workspace/api-server run test:member-validation` runs member input/privacy regression tests.
- `pnpm --filter @workspace/api-server run test:support` runs support integration tests against the development database. It creates uniquely identified synthetic members and removes only those members and their linked test data on completion.
- `pnpm --filter @workspace/api-server run test:pledges` covers cadence, renewal/idempotency, concurrent capacity, cancellation, safe edits, pause/resume, eligibility, matching/fulfilment and ownership. Its simulated clocks are scoped to its own synthetic pledge IDs, never all members.
- `pnpm --filter @workspace/api-server run test:circles` covers beneficiary consent, invitation security, scoped roles, tasks/recurrence, concurrent assignments, private message audiences, pledge/match capacity, removal, withdrawal and closure. It removes only its own synthetic fixtures; clock simulation is scoped to its own circles.
- `pnpm --filter @workspace/api-server run test:professionals` covers private profiles, reviewer permissions and self-verification, credential transitions/expiry, anonymous outputs, regulated-service gates, shared capacity/fulfilment, profile invalidation and Care Circle integration. It removes only its own synthetic members and review-role fixtures.
- `pnpm --filter @workspace/api-server run test:table` covers private host applications/manual approvals, safe publishing/editing, organization disclosure consent, Eastern/DST times, concurrent capacity, duplicate/unauthorized requests, confirmation, logistics privacy, attendance, cancellation/invalidation, expiry, reporting and private Care Circle suggestions. Synthetic members and temporary reviewer grants are removed after testing.
- `pnpm --filter @workspace/api-server run test:organizations` covers private organization applications, independent manual review and self-review prevention, non-enumerating consented team invitations, role-based access and cross-organization isolation, offer/pledge/Community Table contribution attribution and invalidation, volunteer logistics tasks, cross-organization collaboration consent and Care Circle isolation. Synthetic members and temporary reviewer grants are removed after testing.
- `pnpm --filter @workspace/api-server run test:admin` covers denied-by-default admin authorization, self-review/self-suspension prevention, consolidated safeguarding report resolution, administrative audit trail, account restriction/suspension blocking new commitments while preserving existing agreed matches, separated Community Impact calculations, city privacy-threshold suppression and neutral human-review activity signals. Synthetic members and temporary reviewer grants are removed after testing.
- `pnpm --filter @workspace/api-spec run codegen` regenerates API hooks and validators after contract changes.
- `pnpm --filter @workspace/db run push` applies schema changes to the development database only.
- Clerk keys are managed as secrets. Never commit their values or log member data.

## Brand

- Forest emerald: `#092E25`
- Champagne gold: `#D4B77D`
- Warm ivory: `#F8F5ED`
- Obsidian: `#171C19`
- Tagline: “Goodness grows together.”
