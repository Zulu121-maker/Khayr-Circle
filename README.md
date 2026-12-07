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

The approved public, mobile-responsive landing page is preserved. Phase 2 adds:

- Managed Clerk registration, sign-in, sign-out and persistent browser sessions.
- Private onboarding with full name, verified account email, city, optional interests and contribution preferences, and explicit privacy/community acknowledgements.
- A protected member dashboard, real private account activity, and editable profile settings.
- One account for giving, receiving and volunteering; no donor/recipient classification.

Give & Receive, Khayr Pledges, Care Circles, Community Table and notifications are clearly marked **Coming soon**. Matching, fulfilment and those full workflows are not implemented or simulated.

See [member privacy and security](docs/member-privacy-and-security.md) for data handling, acknowledgement wording, route protection and operational limitations. No application publication is part of Phase 2.

## Development

- Run the configured web and API workflows; both are needed for authentication and member pages.
- `pnpm run typecheck` checks the entire workspace.
- `pnpm --filter @workspace/api-server run test:member-validation` runs member input/privacy regression tests.
- `pnpm --filter @workspace/api-spec run codegen` regenerates API hooks and validators after contract changes.
- `pnpm --filter @workspace/db run push` applies schema changes to the development database only.
- Clerk keys are managed as secrets. Never commit their values or log member data.

## Brand

- Forest emerald: `#092E25`
- Champagne gold: `#D4B77D`
- Warm ivory: `#F8F5ED`
- Obsidian: `#171C19`
- Tagline: “Goodness grows together.”
