# Phase 12D contextual workflow audit

## Scope and release status

This audit addresses the mandatory platform-wide correction, not merely the quoted legal-consultation message. Changes are confined to the web application and isolated browser-session demonstration. No backend source, database schema, authentication configuration, secrets, artifact configuration or published deployment was changed.

**The contextual audit and its available local verification are complete. Phase 12D as a whole is not being submitted for approval.** The production workflow dependency and verification limits below remain explicit.

The existing production backend still requires a dated structured plan and both plan agreements before completion. The isolated demonstration now supports direct private coordination and independent completion without a mandatory structured plan. Removing the production requirement needs separate authorization; the frontend has not been made to falsely promise that an unsupported production action will work.

## Actor model

| Workflow | Creator / owner | Response and final acceptance | Communication / completion | Reviewer authority |
|---|---|---|---|---|
| Support offer | Contributor | Recipient responds; listing owner gives final acceptance or declines | Both participants coordinate privately after acceptance; both confirm independently | None in routine acceptance |
| Support request | Person needing assistance | Supporting member responds; original requester gives final acceptance | Responder is provider, original requester is recipient | None in routine acceptance |
| Professional offer / pledge | Reviewed professional | Same participant model; currently valid verification is checked before new availability/reservation | External professional channel; logistics only, no client records | Credential decisions only, no consultation acceptance |
| Recurring pledge | Pledge contributor | Each period uses shared listing/match capacity and participant acceptance | Existing commitments survive intake pauses | No routine acceptance role |
| Care task | Coordinator with active beneficiary consent | Contributor volunteers or receives a proposal; proposals require contributor acceptance | Assigned contributor marks done; independent coordinator confirms | No implied circle membership |
| Community Table | Approved host | Adult guest requests one seat; host confirms or declines | Confirmed guest and host share private logistics; host records attendance | Host/venue approval, not individual seat acceptance |
| Organization resource | Authorized team owner/coordinator | Same underlying offer, pledge or gathering workflow | Resource ledger remains shared with the corresponding module | Independent organization review, not team membership |
| Organization volunteer task | Authorized coordinator | Open task claimed by team member or offered to a specific member | Accepted assignee completes | No team-management authority implied |
| Collaboration | Authorized organization representative | Different approved organization receives and accepts/declines | Each team maintains its own logistics plan | No beneficiary-record access |
| Safeguarding | Member submits private concern | Independent reviewer triages and finalizes | Forward-only transitions and private audit | Scoped review only, no participant impersonation |

## Central contextual configuration

One typed configuration supplies the contribution noun, relevant coordination methods, private-message prompt, acceptance confirmation and independent-completion language. Shared match permissions remain separate from reviewer permissions. Professional subtypes take priority over their broad category.

| Contribution | Coordination |
|---|---|
| Meals, groceries and household items | Pickup or delivery |
| Physician / healthcare provider | External clinic appointment |
| Dentist | External dental appointment |
| Physiotherapist | External treatment appointment |
| Lawyer | External legal consultation |
| Accountant | External financial or tax guidance consultation |
| Tutor / teacher | Learning session |
| Career mentor | Mentoring session |
| Transportation | Journey, meeting point and timing |
| Companionship | Visit or check-in |
| Other practical or unknown services | Coordinate privately with the other member |
| Care Circles | Assigned coordinated care task |
| Community Table | Gathering and attendance |
| Organization work | Resource distribution, volunteering or community initiative |

## Findings and corrections

| Inconsistency | Root cause | Correction | Affected modules / evidence |
|---|---|---|---|
| Legal acceptance suggested goods pickup/drop-off | One simulated acceptance string reused for every match | Removed automatic acceptance message; render contextual system confirmation | Support Exchange, Professional Giving, full demo; legal browser journey and regression |
| Non-regulated sessions offered courier/delivery methods | Shared screen used every technical method enum | Context supplies only relevant methods; unknowns use appointment/session methods, not goods defaults | Shared match screen, professional/tutoring/mentoring/journey/companionship flows; subtype matrix test |
| Generic professional service descriptions ignored subtype | Broad support category used instead of professional metadata | Subtype-first resolver for physician, dentist, physio, lawyer, accountant, tutor and career mentor | Professional listings and match coordination |
| Completion forced a dated form in the demo | Production-style plan flags reused as unconditional UI/action prerequisite | Demo plan is optional; direct private messages and independent two-party completion work after mutual acceptance | Match screen, activity next steps, demo handler; browser walkthrough without saved plan |
| Acceptance wrote a message as the other participant | Transition and participant conversation were conflated | Acceptance changes state and contextual system notice only; explicit simulated reply is separately labelled | Demo counterpart panel and conversation |
| Previously generated wrong acceptance remained in local sessions | Existing session messages outlived code changes | Remove only the exact obsolete generated message on load, never rewrite participant-authored content | Demo session store |
| Pledge and support form hints assumed food | Static grocery/collection examples used across categories | Neutral contribution, availability and eligibility hints | Support creation, professional/ordinary pledge forms |
| Activity still required a plan after demo form became optional | Activity next-step logic was independent of match controls | Demo-aware contextual next step; production retains its real prerequisite | Activity history, match next step, dashboard-derived activity |
| Reviewer flag could be confused with participant power | Local handlers lacked consistent actor gates | Explicit demo-only reviewer gate plus independent participant, circle, organization and host checks | Governance, reviews and all local mutation modules |
| Circle volunteering assigned immediately | Simplified local transition bypassed coordinator acceptance | Volunteering records interest only; coordinator approval/proposal and contributor acceptance are distinct | Care Circles; permission and completion regressions |
| Circle completion skipped independent confirmation | Mark-done directly set Completed and counted impact | Contributor mark-done waits for independent coordinator; count once on confirmation | Care task UI, dashboard and impact |
| Circle action names disagreed with actual UI contract | Local handler used invented accept/confirm names | Use accept_assignment, decline_assignment, approve and confirm_complete | Circle task forms and actions |
| Circle coordinator could withdraw another person's consent | Action handlers trusted requested action without checking actor | Beneficiary-only withdrawal; coordinator management scoped; ordinary self-consent impersonation rejected | Care Circles and invitations |
| Left participants retained apparent membership | Local record remained in lists with inactive participant | Filter member-circle views; reject detail access without active participation | Circles and dashboard |
| Recurring demonstration copied an assignment forward | Incomplete recurrence demonstration | Simulated confirmed completion produces an unassigned next occurrence | Care demo; automated assertion |
| Guest could confirm own seat or attendance | Local attendance endpoint did not distinguish host from guest | Host-only confirmation, decline and attendance; guest cancellation remains separate | Community Table; permission regression |
| Host could request own guest seat | Missing local ownership check | Reject self-reservation | Community Table |
| Private venue/guest data appeared before confirmation | Stored gathering detail returned wholesale | Redact private venue/contact fields for unconfirmed guests and remove other guests from guest views | Table browse/detail and organization resource snapshots |
| Attendance could increment twice | Missing terminal-state validation | Reject repeated normal/simulated attendance transitions; deduplicated impact IDs | Table handlers and impact |
| Simulated seat confirmation inserted a host welcome message | Confirmation also wrote participant conversation | Removed the inserted welcome; seat confirmation now changes status only | Table demo; empty-thread regression after confirmation |
| Suggestion card showed the original seat count | Suggestion retained a copied gathering snapshot | Read current canonical capacity when returning private suggestions | Table suggestions and My Table; regression checks equality |
| Guest confirmation toast said attendance updated | One toast reused across different seat actions | Typed action-specific result labels distinguish confirmation, decline, cancellation and attendance | Shared Table UI, including production component |
| Named weekdays did not match relative seed dates | Fixtures added arbitrary day offsets | Generate the next matching weekday and keep registration deadlines safely in the future | Care and Table scenarios; calendar regression |
| Gathering timestamps treated Toronto clock input as UTC | Local handler concatenated a Z timestamp | Convert Toronto wall-clock times with daylight-saving awareness; preserve actual deadline and publication input | Gathering creation/editing; winter/summer regression |
| Future gathering showed prior attendance without guest records | Handwritten fixture totals represented inconsistent event states | Future events start with zero attendance; held seats have explicit fictional guest records and never host self-attendance | Four Table demonstration gatherings |
| Edited gathering silently ignored form fields | Partial handwritten update did not follow the form contract | Persist date/time, accessibility, dietary, eligibility, deadline and publication fields; require acknowledgement before changing agreed details | Gathering editing and organization-linked gatherings |
| Host credential edits left old reviewed gatherings available | Profile invalidation did not reach owned events | Require explicit cancellation acknowledgement and cancel upcoming owned gatherings through the shared local action | Host profile, private reservations and Table |
| Gatherings cancellation left active guest records | Only gathering status changed | Close pending/confirmed reservations and disable bookings without inventing attendance | Community Table |
| Reviewer decisions could repeat or use stale application versions | Local review handler trusted arbitrary status writes | Version checks, allowed forward transitions, required independent checks and self-review locks | Professional, host and organization reviews |
| Admin member-status action used wrong input/output fields | Handwritten handler diverged from generated API contract | Use accountStatus/reason and expected message response; reject self/duplicate changes | Governance account safeguards |
| Submitted support reports were absent from local review queue | Support report ledger was not linked to governance ledger | Add private governance report record on submission | Support Exchange and Safeguarding |
| Organization form data produced placeholder resource | Handler ignored nested offer/pledge/gathering input | Dispatch real nested form payload through shared local contribution handlers and link real entity | Partner Organizations and shared ledgers; regression |
| Organization resource pause did not stop shared intake | Only display wrapper changed | Pause underlying offer/pledge/gathering intake while preserving agreed commitments | Organizations, Support Exchange, Khayr Pledges, Table |
| Organization approval fabricated current-user membership | Approved review case inserted an arbitrary Volunteer role | Approval does not grant membership; membership-filtered home/detail access remains enforced | Organization reviews and portal |
| Organization collaboration had no receiving-side record | Only outgoing proposal was created | Add separate receiving-side record; only receiver accepts; synchronize status and team plans | Partner collaboration |
| Team removal could discard accepted tasks | Membership action removed record unconditionally | Require assigned commitments to be resolved before removal | Organization volunteering |
| Team action accepted unsupported roles or coordinator changes | Handler trusted arbitrary role/action strings | Allow only supported team roles/actions; owner-only coordinator management | Organization invitations, team and volunteer actions |
| Featured physician reservation count lacked backing commitments | Capacity numbers were handwritten without separate records | Three fictional reserved commitments and seven available out of ten; other recipients not exposed as current member's matches | Professional demo fixtures; inventory regression |
| Professional pledges absent from community active-pledge total | Impact counted current member's pledges only | Include active community professional pledges; keep current-member pledge list private | Community Impact |
| Expired/unverified professional could receive direct local interest | Demo interest skipped current credential check | Gate new interest on current verification without per-consultation reviewer approval | Professional demo booking |
| Wrong-category source pairing was silently ignored | Optional source handling only checked ownership/capacity partially | Reject incompatible kind/category/city/capacity rather than silently proceeding | Support Exchange and Care Circle resource matching |
| Professional coordination accepted sensitive records locally | Demo omitted professional record safeguard | Reject clinical/legal/identity/financial record content in external professional plan notes and messages | Professional demo messages and optional coordination |
| Cancelling care left linked support quantity reserved | Circle task state did not release the canonical match | Shared idempotent cancellation releases only unfinished support reservations | Care cancellation/withdrawal/closure and shared capacity; regression |
| Contributor could access general circle messages/invites | Local detail returned full coordinator view | Hide invitations and non-assigned task messages; contributor messages require own assigned task | Private Care Circle views |
| Normal and simulated recurring completion differed | Separate completion branches duplicated behavior | Shared completion helper schedules a fresh unassigned occurrence and deduplicates impact | Care Circle contributor/coordinator paths |
| Professional impact wording excluded learning/mentoring | Metric described every professional contribution as an external clinic appointment | Label consultations, learning and mentoring accurately, including professional source-side pairings | Community Impact |

## Module coverage

- **Support Exchange:** shared listing forms, interest, final acceptance, messaging, optional demo plan, completion and cancellation were reviewed. Offer and request actor directions have regression coverage.
- **Khayr Pledges:** shared listing/match workflow, form prompts, capacity, pause/resume and community impact were reviewed. Existing production pledge regressions pass.
- **Care Circles:** participant/coordinator separation, consent, assignments, task completion, recurrence, linked resource reservations and impact were reviewed.
- **Professional Giving:** subtype vocabulary, verification-before-availability, external coordination, no client records and reviewer separation were reviewed.
- **Community Table:** adult seat requests, host decisions, private logistics, cancellation and attendance were reviewed.
- **Partner Organizations:** team role isolation, nested resource inputs, linked ledgers, volunteering, collaborations and independent organization approval were reviewed.
- **Governance and Safeguarding:** denied-by-default access, independent reviews, forward report transitions, account-status actions and audit history were reviewed.
- **Dashboard / activity / impact:** linked state, category-aware next steps, independent completion counts and illustrative privacy thresholds were reviewed.
- **Judge Guided Tour:** the goods-specific library pickup example belongs to its student-grocery story, not a professional consultation. It remains a separately labelled scripted tour rather than evidence of real participant actions.
- **Full-platform demo:** unknown endpoints remain fail-closed; ordinary member and simulated reviewer perspectives remain explicit; fictional participant simulation is separate from reviewer decisions.

## Verification ledger

- Typechecks: libraries, API, sandbox and scripts passed the workspace check; the final frontend typecheck passed after fixture contract corrections.
- Frontend production build: **passed** on the final source. Existing tooltip sourcemap-reporting and large-bundle warnings remain non-blocking. No publishing occurred.
- Existing backend regressions: **68 passed** (member 4, support 8, pledges 10, circles 12, professionals 10, Community Table 13, organizations 5, governance 4, release readiness 2).
- Contextual regression suite: **15 passed** on the final source, including every seeded professional subtype, pending venue privacy, current suggestion capacity and no automatic seat-confirmation message.
- Existing local isolation regressions: **4 passed** on the final source.
- Existing local Support Exchange / pledge / impact regressions: **3 passed** on the final source.
- Total automated tests: **90 passed** across the existing backend and local demo suites.
- Browser legal-consultation walkthrough: **passed** from request through owner acceptance, private message, explicit simulated legal reply and independent completion without a saved structured plan. No goods methods or pickup/drop-off instructions appeared. Desktop 1280×800; mobile 390×844 rendered without horizontal overflow.
- Browser network observation: completed-resource timing showed zero `/api/` requests. This is not a full packet capture. Automated transport tests separately assert zero fetch calls and zero auth-token reads.
- Browser observation about remaining reserved capacity: expected, not a bug. The lawyer starts with another fictional reserved commitment; completing the new reservation leaves that existing reservation intact.
- Browser contributor walkthrough: **passed** for incoming meal-offer response, contributor final acceptance, correct goods methods, private message and both completion confirmations without saving a plan.
- Browser care walkthrough: **passed** for assigned contributor mark-done, no self-confirmation, explicit fictional independent coordinator confirmation, fresh unassigned recurring occurrence, and actual coordinator confirmation of a different contributor's task.
- Browser Table walkthrough: **passed** for adult guest request, hidden venue before confirmation, no guest self-confirmation, explicit fictional host confirmation, private message, explicit simulated attendance, owner-only host confirmation of a different guest, and no host self-seat.
- Browser reviewer walkthrough: **passed** for ordinary member exclusion from queues, explicit simulated-reviewer view, professional verification, independent organization approval without fabricated membership, safeguarding Under review → Resolved with restriction and audit, and renewed denial after returning to Member.
- Browser organization walkthrough: **passed** for owner-created Transportation offer appearing with its real title and capacity in `/explore`, open team task claim/completion without falsely fulfilling member support, and Volunteer role lacking resource/team/review controls.
- Browser dashboard, impact, professionals and Judge Guided Tour: **passed** for changed-state rendering and relevant copy. Grocery language in the tour's grocery story and general impact metric remains appropriate.
- Mobile: **passed** at 390×844 for tested legal, care, Table, reviewer and organization pages. Wide tables remain within their own scroll containers.
- Browser-reported stale references and transient blank captures occurred during development hot reloads. A final capture showed the DOM still mounted and then rendering without reload; no corresponding application stack trace was logged. This is an observation, not a claim that every possible render issue was eliminated.
- Browser-observed stale suggestion count and ambiguous confirmation toast were corrected afterward and checked through the relevant regression/source/type checks. They were not subjected to another full browser pass.
- Final managed frontend restart and unauthenticated demo-entry screenshot: **passed**; running server logs showed no frontend startup errors.

## Production workflow change requiring separate approval

The production support completion action explicitly requires saved method, date and both plan agreements. Removing this requirement would change the backend behavior for Support Exchange, professional consultations, pledge-backed matches and Care Circle linked resources.

Proposed separately approved change: allow both mutually accepted participants to coordinate directly, keep structured plans optional, preserve external-channel safeguards for regulated services, and retain independent completion, capacity accounting and actor permission checks. The existing backend tests that assert mandatory dated plans must change alongside the implementation. This has **not** been implemented.

## Remaining limitations

- The application has not been published or deployed. The live published version does not include these changes.
- This is not a complete authenticated production browser walkthrough. Production behavior was reviewed in source and existing backend tests, without creating real members or production data.
- Local demo-only simulated host check-in can advance an upcoming fictional event for demonstration. It must not be interpreted as real attendance or production permission to record future attendance.
- The local recurrence demonstration is not a replacement for the backend's anchored, rolling-horizon recurring schedule implementation.
- The current demo account has participant, coordinator, host and organization roles in different seeded contexts. It is not a complete switchable multi-account professional identity environment; professional provider-side authentication has not been verified in a real signed-in browser.
- Professional counterpart acceptance/reply/completion were exercised through explicit local simulation, not through a second real authenticated account.
- Calendar fixes, explicit backing guest records, removal of the simulated host welcome and final privacy/capacity guards landed after the relevant browser steps. Their final automated/type/build checks passed; the whole browser pass was not repeated.
- A newly reset demo loads the corrected scenario dates and backing records. Existing local sessions are preserved rather than silently discarded. Reset affects only fictional local state.
- Other Phase 12D feature-parity gaps remain: local organization invitation delivery is illustrative rather than real email; the demo is not a multi-account authorization certification; backend recurring schedules and professional-profile invalidation remain governed by their unchanged production implementation.
- No separate professional-provider authenticated walkthrough was possible within the single fictional demo account. This verification limitation prevents claiming that every requested production actor path has been browser-certified.
