# Overall project progress

> **Turkish item-list import:** recognized Turkish XLSX/UTF-8 CSV headers, semicolon/decimal-comma conventions, Turkish SKU/source text, full preview and confirmed native draft creation are locally verified. Turkish text is not mislabeled as English/Arabic; translations remain a separate edit before dashboard publication. 9 focused tests, 47 broader regressions, disposable native acceptance and synthetic browser checks pass; deployed acceptance and Turkish UI remain deferred. Overall **~53%, not production-ready**. See [import contract](BULK-PRODUCT-IMPORT.md).


> **Bulk upload v1 checkpoint:** EN/AR XLSX/CSV template → validation/full preview → explicit confirmation → background native draft products/variants/prices/initial stock → per-row results. Create-only, bounded, actor-owned, no publication or existing stock changes; native/schema and isolated browser checks pass. [Scope, security and deployment gates](BULK-PRODUCT-IMPORT.md). Stats exports and Turkish UI are still separate unfinished slices. Overall **~53%, not production-ready**.

> **Current notification-slice closeout:** local implementation and synthetic acceptance cover merchant recovery/verification, admission and native-card payment receipts, the existing guarded manual-shipment action, and confirmed full-refund/cancellation notices. See [coverage, exclusions and deferred deployment acceptance](NOTIFICATIONS-CLOSEOUT.md). Default off; no real delivery/deployment acceptance. Overall **~53%, not production-ready**. This supersedes older notification checkpoint statements below.


> Shipment email checkpoint: committed full-order manual “mark as sent” facts now produce EN/AR notifications through the selected Medusa email provider, with a separate explicit enable flag/watermark, durable duplicate prevention and labeled Orders status. Rollback/no-send and committed native shipment acceptance pass with synthetic delivery. See [scope and rollout](SHIPMENT-NOTIFICATIONS.md). Overall **~53%, not production-ready**.


> Email provider checkpoint: one installation-selected **Brevo or SendGrid** provider using Medusa's abstraction; order receipts use its public notification module, confidential recovery uses the same provider class without native content persistence, and durable dispatch deduplication remains. See [provider options](NOTIFICATION-PROVIDERS.md). Guarded manual-shipment receipts now have local synthetic verification; native captured-card and confirmed full-refund/cancellation notices now pass local synthetic verification; real delivery remains unverified. Overall **~53%, not production-ready**; no account/key/DNS action needed yet.


## Current scope and precedence

Overall **~53%, not production-ready**. This rough whole-project estimate is unchanged by scope simplification. Older milestone tables and checkpoint narratives below are historical, not current arithmetic or release approval.

- Brevo staging checkpoint: paid-admission receipts now reuse the existing fixed HTTPS transport, with a durable once-only dispatch journal and read-only Orders status. Synthetic PostgreSQL/HTTP and a real guarded native-order fixture pass; no live mail. Native captured-card receipts and confirmed full-refund/cancellation notices now pass local synthetic checks. Non-admission shipment operations are not implemented and are not added by this email slice. See `docs/ORDER-NOTIFICATIONS.md` (or `ORDER-NOTIFICATIONS.md` within docs/).
- One merchant dashboard account only. Keep authentication, recovery and access protections; staff invitations, role management and agency RBAC are out of scope.
- One shipping point only; simple merchant confirmation that an order was sent. No multi-warehouse management.
- Finish the existing bilingual plain-text Blog CMS, then Brevo transactional notifications using existing supported transport/SDK groundwork. Do not replace the CMS or build an unnecessary messaging framework.
- Payments are parked at implemented staging scope: Stripe, Moyasar, iyzico and NOWPayments paths; native regional synthetic refund/cancellation verification passed. This is not real-provider or production acceptance. See ORDER-REFUNDS.md (under docs/ from the repository root).
- All user-dependent accounts, API keys, DNS/domain setup and provider approvals are deferred until immediately before test deployment. No user action required during this development pass.
- Blog development checkpoint: PostgreSQL row-lock revision writes and unique-slug races tested; draft/public snapshot isolation and unpublish preservation tested locally. Populated EN/AR editor and public components now have isolated browser coverage (synthetic admin/data), mobile/RTL/axe and no-JavaScript save. Actual authenticated HTTP publication and deployment/restart/backup acceptance remain open. Brevo transport has seven passing synthetic fixtures; live delivery remains unverified.


**Overall estimate: approximately 53% complete. Not production-ready.**

This covers the **whole merchant-platform project**, not just payment integrations.
It is a rough engineering estimate based on the existing nine-milestone roadmap,
not a measured test-coverage percentage, completion guarantee or release approval.
Small internal commits do not automatically increase the headline percentage.

For a stable reporting baseline, each milestone has equal weight. Estimates include
implementation and remaining acceptance work; no milestone is marked fully complete
while its relevant deployment gates are open.

| Milestone | Approximate progress | Main unfinished work |
|---|---:|---|
| 1. Merchant branding/configuration foundation | 90% | Deployment permissions and independent-brand acceptance |
| 2. Media/navigation/storefront content | 80% | Real storage/CDN, deployed restore and content acceptance |
| 3. Commerce configuration/product readiness | 75% | Broader merchant operations and deployed commerce acceptance |
| 4. Blog CMS | 45% | Full editor/content and persistence/security acceptance |
| 5. Payments | 50% | Merchant saved-account activation; remaining shopper paths and real provider verification |
| 6. Order completion/operations | 35% | Complete stock, confirmation, fulfillment, returns/refunds and end-to-end acceptance |
| 7. Messaging/bot integrations | 5% | Confirmed channel scope, delivery integration and acceptance |
| 8. Compliance/security | 15% | ZATCA implementation/qualified review, broader permissions and security acceptance |
| 9. Deployment/onboarding/upgrades | 25% | Runtime packaging validation, clean install, backup/restore, upgrades and handover |

Historical equal-weight arithmetic (superseded): `(90+80+75+45+50+35+5+15+25)/9 ≈ 47%`. The current ~53% estimate incorporates later payment milestones; the older inputs below are not a current measured score.
These inputs are explicitly subjective milestone estimates, not audited earned value.
See `REQUIREMENTS-AND-ROADMAP.md` for the full scope and `PLATFORM-PROGRESS.md`
for evidence and historical checkpoints. Revise estimates when a substantive
milestone or acceptance gate changes, not merely when code or documentation grows.

## Latest development checkpoint

- Stripe and Moyasar have deployment-configured native **test** checkout reference
  paths, not merchant no-env activation.
- iyzico now has an explicit sandbox-only shopper handoff/callback/return, owned
  native order verification and durable first Refund V2 path. Local native/HTTP
  and isolated browser acceptance passed with provider traffic simulated. It is
  still not live/account-verified or merchant no-env activation. See
  [the milestone](NATIVE-IYZICO-CHECKOUT.md).
- NOWPayments has gated implementation; no claim of complete merchant checkout.
- Latest checks: 150 payment/related tests, disposable native workflow suite with
  provider API I/O simulated, isolated Chromium shopper-flow tests, repository
  typecheck and storefront production build. No real provider checkout or
  refund was performed. Database migrations were applied only to scratch databases.
- Real gateway accounts, wallet eligibility/domain setup and production acceptance
  remain unverified. Merchant approvals are separate from developer integration work.

## Tiny report format

Future development replies should include a short overall-project line, for example:
**Overall project: ~53% (estimate; not production-ready).**
Keep changes, next step and untested/action notes brief. Do not label incomplete
payments, compliance, deployment or shopper flows finished to increase this estimate.
