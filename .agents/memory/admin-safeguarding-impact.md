---
name: Administration, Safeguarding & Impact boundaries
description: Durable rules for admin authorization, safeguarding privacy boundaries, suspension commitment-preservation, honest impact reporting and isolated Buildathon demos.
---

- Reuse `professional_reviewers` (`requireReviewer`) for platform admin authorization; keep real administrator access denied by default and unconfigured until the founder opts in.
- Never expose private member messages, Care Circle tasks or beneficiary identities in the safeguarding centre; enforce self-review and self-restriction blocks.
- Account restriction/suspension (`ensureActiveAccount`) blocks initiating new commitments while preserving existing agreed commitments for safe completion or cancellation.
- Community Impact must separate units and fulfilment bases, suppress non-pilot cities with <3 combined records for privacy, always highlight Barrie as the pilot city, and never claim volunteer hours without recorded durations.
- Keep the Buildathon admin/impact demo (`/admin/demo`) 100% local React state with zero API calls so judges can explore safely without real admin credentials.

**Why:** Preserves member dignity, prevents accidental admin privilege escalation or data exposure, ensures safeguarding actions never strand already-agreed support, and keeps impact metrics strictly truthful.
**How to apply:** Apply `ensureActiveAccount` to any new commitment-initiation flow, route any new safeguarding report source through the privacy-safe admin queue with self-involvement checks and `admin_audit` logging, and keep any new impact metric unit-separated.
