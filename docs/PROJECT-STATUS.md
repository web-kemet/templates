# Overall project progress

**Overall estimate: approximately 45% complete. Not production-ready.**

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
| 5. Payments | 40% | Merchant saved-account activation; remaining shopper paths and real provider verification |
| 6. Order completion/operations | 30% | Complete stock, confirmation, fulfillment, returns/refunds and end-to-end acceptance |
| 7. Messaging/bot integrations | 5% | Confirmed channel scope, delivery integration and acceptance |
| 8. Compliance/security | 15% | ZATCA implementation/qualified review, broader permissions and security acceptance |
| 9. Deployment/onboarding/upgrades | 25% | Runtime packaging validation, clean install, backup/restore, upgrades and handover |

Equal-weight arithmetic: `(90+80+75+45+40+30+5+15+25)/9 = 45%`.
These inputs are explicitly subjective milestone estimates, not audited earned value.
See `REQUIREMENTS-AND-ROADMAP.md` for the full scope and `PLATFORM-PROGRESS.md`
for evidence and historical checkpoints. Revise estimates when a substantive
milestone or acceptance gate changes, not merely when code or documentation grows.

## Latest development checkpoint

- Stripe and Moyasar have deployment-configured native **test** checkout reference
  paths, not merchant no-env activation.
- iyzico has unregistered native session/cart/order/auto-capture wiring and the first
  full-or-partial payment-level Refund V2 path, with durable write reservations and
  identical-request replay. Its protected hosted handoff/callback and broader
  recovery remain incomplete.
- NOWPayments has gated implementation; no claim of complete merchant checkout.
- Latest checks: 145 payment/related tests, disposable native workflow suite with
  provider API I/O stubbed, and repository typecheck. No real provider checkout or
  refund was performed. Database migrations were applied only to scratch databases.
- Real gateway accounts, wallet eligibility/domain setup and production acceptance
  remain unverified. Merchant approvals are separate from developer integration work.

## Tiny report format

Future development replies should include a short overall-project line, for example:
**Overall project: ~45% (estimate; not production-ready).**
Keep changes, next step and untested/action notes brief. Do not label incomplete
payments, compliance, deployment or shopper flows finished to increase this estimate.
