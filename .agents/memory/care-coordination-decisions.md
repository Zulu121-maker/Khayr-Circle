---
name: Care coordination decisions
description: Consent and scheduling tradeoffs that should stay consistent when extending private Care Circles.
---

Generate recurring care on a rolling four-week horizon, skip never-generated past dates after downtime, and leave each new occurrence unassigned.

**Why:** Missed care must not appear to have happened, and agreement to one task is not consent to every future occurrence.

**How to apply:** Keep retries idempotent and preserve existing historical/committed occurrences. A future standing-assignment feature requires separate, explicit contributor consent.

Until structured start/end times exist, allow at most one active care assignment per contributor per day across circles and check dated support plans too.

**Why:** Human-written timeframes cannot be reliably compared for overlap. Conservative rejection is safer than suggesting a contributor has accepted conflicting commitments.

**How to apply:** Explain this limitation in forms. Do not relax it by comparing free-text strings; replace it only with an explicit time-slot/timezone design.

External offer/pledge providers remain in the existing anonymous match relationship; they do not automatically join the private circle.

**Why:** Resource agreement is not consent to reveal the beneficiary or circle's circumstances. Additional group membership requires its own invitation and acceptance.

**How to apply:** Never copy private task descriptions or circle names into community listings, matching explanations or prospective-provider messages.
