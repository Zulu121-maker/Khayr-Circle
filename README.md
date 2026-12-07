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

**Khayr Pledges, Care Circles, Community Table and notifications remain Coming soon.** No recurring commitments, payments, cash transfers, gift cards, ratings, rankings, public identities, professional-verification portal, paid integrations or external messaging were added. Professional-service listings are limited to non-regulated practical expertise; regulated work must wait for appropriate verification.

See [member privacy and security](docs/member-privacy-and-security.md) for consent, stored data, authorization, matching integrity and operational limitations. This work does not publish the application or change production data.

## Development

- Run the configured web and API workflows; both are needed for authentication and member pages.
- `pnpm run typecheck` checks the entire workspace.
- `pnpm --filter @workspace/api-server run test:member-validation` runs member input/privacy regression tests.
- `pnpm --filter @workspace/api-server run test:support` runs support integration tests against the development database. It creates uniquely identified synthetic members and removes only those members and their linked test data on completion.
- `pnpm --filter @workspace/api-spec run codegen` regenerates API hooks and validators after contract changes.
- `pnpm --filter @workspace/db run push` applies schema changes to the development database only.
- Clerk keys are managed as secrets. Never commit their values or log member data.

## Brand

- Forest emerald: `#092E25`
- Champagne gold: `#D4B77D`
- Warm ivory: `#F8F5ED`
- Obsidian: `#171C19`
- Tagline: “Goodness grows together.”
