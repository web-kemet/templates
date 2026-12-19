# Pre-staging repository gap review

Review date: 2026-12-09. Baseline: `974e793`, plus the market-aware address-book
change accompanying this review. This supports the [master delivery report](PRODUCT-DELIVERY-REPORT.md),
not a second completion ledger. Overall estimate: **about 50%, planning range 45–60%**.

## Decision: integration staging, not release staging

VPS modifications remain paused. The two DNS records are user-reported as created;
DNS resolution/certificates have not been verified here. The reported host is Ubuntu
24.04 with CloudPanel, existing Nginx/Node websites, no Docker, approximately 6 GiB
available RAM and 39 GiB free disk at inspection. Those resources are shared, not
reserved for this product. Do not replace CloudPanel Nginx or reuse its existing Redis.

The current `deploy/compose.yaml` still contains the dedicated-host Caddy deployment.
**Follow-up:** the [CloudPanel candidate](CLOUDPANEL-STAGING.md) now provides a standalone
loopback-only Compose entrypoint and fail-closed proxy references. It has not been
validated with Docker/Nginx or deployed. At this review baseline the variant was only
proposed; this follow-up does not imply host approval or runtime acceptance. Docker
installation, localhost-only published ports, trusted proxy/origin behavior, firewall
interaction and rollback must be reviewed before any shared-host installation.

## Classification

- **CODE**: implementation or product behavior still missing/restricted.
- **VERIFY**: existing implementation needs connected/integrated acceptance.
- **EXTERNAL**: host/provider/DNS/account/data access needed, supplied privately at execution.
- **SCOPE**: a requirement or supported boundary needs explicit disposition. No automatic exclusion.

An item may have several classes. A passing local test does not close its deployment gate.

| Master ID | Classes                       | Repository-backed finding / next acceptance                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A01       | CODE, VERIFY, EXTERNAL        | `deploy/compose.yaml`, `Dockerfile`: dedicated-host candidate exists; additive CloudPanel candidate now supplied; Docker/Nginx runtime acceptance remains open before host changes.                                                                                                                                                                                                                                                                    |
| A02       | VERIFY, EXTERNAL              | Backend server/worker env in Compose and scheduled jobs exist. Real Redis/event/lock behavior, S3 persistence and workers together are not established by PostgreSQL fixtures.                                                                                                                                                                                                                                                                          |
| A03       | VERIFY, EXTERNAL              | `src/scripts/create-first-merchant.ts`, `lib/first-merchant.ts`, dashboard `/{locale}/setup`: offline native creation/repeat refusal/HTTP login checked. Target HTTPS private-file handling and full operator→merchant handoff still open. Remote public claim UI is absent, not required to use this protected operator-assisted path.                                                                                                                 |
| A04       | CODE, VERIFY                  | `installation-setup.ts`, `commerce-settings.ts`, `shipping-setup.ts`: settings UI exists, but configuration-found is not a tax/shipping/checkout readiness test. Fresh empty-store completion and failures require end-to-end validation.                                                                                                                                                                                                               |
| A05       | VERIFY, EXTERNAL              | No accepted second independent branded installation. Rebranding settings do not prove deployment/data isolation.                                                                                                                                                                                                                                                                                                                                        |
| B01       | VERIFY                        | `customer-orders.ts`, customer detail routes/page: native-ID ownership, totals and supported lifecycle detail implemented. Signed-in connected detail/shipment/refund UI remains to verify.                                                                                                                                                                                                                                                             |
| B02       | CODE, VERIFY, EXTERNAL        | `customer-actions.ts` registers identity then creates customer across separate requests; identity-created/lost-response recovery now uses identity-checked completion with a durable uncertainty stop; manual repair for ambiguous workflow failures remains. `auth-limit.ts` is explicitly process-local, not shared production abuse protection. Customer reset/verification/fencing exists; real delivery and secure account-change coverage remain. |
| B03       | CODE, VERIFY                  | Customer review-only intake and merchant handoff exist (`customer-orders.ts`, `order-operations/returns.ts`). Support is deliberately limited to enrolled/versioned guarded orders; no general unrestricted returns/refunds. Verify both customer and merchant UI over the same real order.                                                                                                                                                             |
| B04       | CODE, VERIFY                  | Hardcoded Saudi address writes/edit restriction found in `customer-actions.ts`/`customer-account.tsx`; addressed in this change with configured-market countries and write-time validation. Owned saved-address checkout is now implemented and native-browser checked; complete purchase→history journey remains open.                                                                                                                                 |
| C01       | VERIFY                        | `promotion-actions.ts`/`promotion-validation.ts`: agreed percentage/code plus native campaign dates exists. Connected cart eligibility/overlap/concurrency checks remain. Separate inactive campaign/promotion writes can partially succeed; no atomic save claim. Advanced promotion types are not silently added.                                                                                                                                     |
| C02       | locally complete              | Bounded native accounting/movement analytics, private CSV/XLSX exports and jobs locally finalized. `MERCHANT-ANALYTICS.md` defines semantics. Do not reopen as an unbounded BI rebuild.                                                                                                                                                                                                                                                                 |
| C03       | VERIFY, EXTERNAL              | Target mixed data reconciliation, load, worker restart/expiry and storage/restore still open. 5,000 direct / 20,000 background / 8 MiB bounds remain explicit.                                                                                                                                                                                                                                                                                          |
| D01       | CODE, VERIFY, EXTERNAL        | Native/synthetic adapters and provider workflows exist; Compose activation paths remain intentionally restricted. Real approved sandbox accounts, callbacks and purchase/refund reconciliation are still needed. Not just a key swap.                                                                                                                                                                                                                   |
| D02       | CODE, VERIFY, EXTERNAL        | Live admission/activation is not finished. Sandbox evidence does not authorize live money. Merchant original account and explicit activation review required.                                                                                                                                                                                                                                                                                           |
| D03       | CODE, VERIFY                  | `order-operations/partial-refund-preview.ts` explicitly rejects tax/discount adjustments; shipping reimbursement is not generalized. Native allocation evidence and operator recovery must be implemented before widening admission.                                                                                                                                                                                                                    |
| D04       | CODE, VERIFY, EXTERNAL        | Regional adapters enforce one refund command per original payment. Repeated partial refunds need provider-specific attribution/reconciliation work, not removal of the guard.                                                                                                                                                                                                                                                                           |
| D05       | CODE, VERIFY, EXTERNAL        | NOWPayments remains gated; closed release/eligibility/recovery gates are not a complete production integration. No local nodes or hosted wallet infrastructure is proposed.                                                                                                                                                                                                                                                                             |
| D06       | CODE, VERIFY, EXTERNAL, SCOPE | Eligible wallets depend on gateway/account/domain. Earlier additional gateway obligations in root `REQUIREMENTS-AND-ROADMAP.md` need explicit disposition rather than silent removal.                                                                                                                                                                                                                                                                   |
| E01       | VERIFY, EXTERNAL              | Brevo/native provider abstraction and auth transport exist. Actual sender/domain verification, key, HTTPS and inbox/expiry/replay checks remain. No secrets requested during this review.                                                                                                                                                                                                                                                               |
| E02       | VERIFY, EXTERNAL              | `customer-lifecycle-email.ts`, minute job and Compose forwarding exist. One durable attempt, uncertain outcome not auto-retried. Actual connected events/provider delivery remain open.                                                                                                                                                                                                                                                                 |
| E03       | CODE, VERIFY, EXTERNAL        | Immutable unknown/review/accepted journal and manual recovery guidance exist; inbound delivery/bounce/suppression ingestion/monitoring and operator reconciliation UI are missing.                                                                                                                                                                                                                                                                      |
| F01       | CODE, VERIFY                  | Security controls exist, but no complete application-wide dependency/privacy/auth/rate-limit acceptance. In particular registration/login shared abuse protection and trusted proxy behavior must not be assumed from reset-flow limits.                                                                                                                                                                                                                |
| F02       | VERIFY, EXTERNAL              | Migrations/guards/runbooks are not a demonstrated deployed backup/restore/upgrade/restart cycle. Test against a restored copy, preserving native financial and immutable histories.                                                                                                                                                                                                                                                                     |
| F03       | VERIFY, EXTERNAL              | Shared VPS is not a dedicated 8 GiB budget. Actual concurrent load/build/RAM/disk/container logging growth must be measured before promising capacity.                                                                                                                                                                                                                                                                                                  |
| F04       | CODE, VERIFY                  | Significant synthetic/native responsive/localized checks exist. Final connected empty/populated/failure journeys, RTL and accessibility still need acceptance; defects may require code.                                                                                                                                                                                                                                                                |
| F05       | CODE, VERIFY                  | Current matching release archive/images and clean-install/upgrade/handover evidence absent. Existing old standalone archive is not current deliverable.                                                                                                                                                                                                                                                                                                 |
| G01       | CODE, VERIFY, EXTERNAL, SCOPE | Fiscal/invoice persistence is not compliant invoice/credit-note issuance or ZATCA approval. Clarify jurisdiction/obligations, then implement and obtain qualified authority/provider acceptance where required.                                                                                                                                                                                                                                         |
| G02       | SCOPE                         | Root requirements preserve unresolved markets/gateways/compliance. Scope reduction needs explicit agreement, not a checklist edit. Single merchant, single shipping point and simple scheduled percentage offers are already agreed.                                                                                                                                                                                                                    |

Paths in the table are under `apps/backend/src/lib`, `apps/backend/src/scripts` or the
named frontend directories unless fully qualified. Root requirements file is
`REQUIREMENTS-AND-ROADMAP.md`, not `docs/REQUIREMENTS-AND-ROADMAP.md`.

## Concrete findings beyond the high-level checklist

1. **Registration could strand a native identity (follow-up implemented).** Do not solve this by deleting identities,
   blindly creating a second customer, or trusting email as order ownership. The follow-up implements
   authenticated completion against native actor binding and replay after lost responses.
   Ambiguous attempts stop for manual review; see [registration recovery](CUSTOMER-REGISTRATION-RECOVERY.md).
2. **Saved addresses used `country_code: "sa"` for every write.** This was a real product
   gap, not an infrastructure blocker. The accompanying change uses the configured
   default market, provides country selection and revalidates on the server. Unsupported
   existing addresses remain visible/removable; country-service failure pauses edits
   rather than substituting Saudi Arabia. Shipping eligibility is still checkout's job.
3. **The original account/cart browser regression is restored; populated-order/purchase acceptance remains open.** `scripts/test-customer.mjs`
   previously assumed `bubbles-olive` and stopped there. It now uses an eligible real
   product and verifies current add feedback, item retention and ownership. The full
   EN/AR account/cart suite passes; paid purchase and populated lifecycle remain open.
4. **Old feature documents can describe superseded states.** `CUSTOMER-ACCOUNTS.md` still
   contained pre-recovery/no-detail claims; it is historical evidence, not the current
   security specification. Current changes are linked explicitly; do not infer missing
   code solely from old milestone prose.
5. **Deployment advice exceeded delivered artifacts.** CloudPanel adaptation was proposed,
   not built. No Docker/HTTPS/Redis acceptance or VPS modifications are claimed here.

## Execution queue before final release staging

1. Close customer journey code gaps: market-aware address book (this change), registration
   reconciliation, saved-address checkout and supported account-change/security behavior.
2. Repair/run the real signed-in customer browser flow with owned order detail and
   merchant return handoff; keep missing payment/provider dependencies explicit.
3. Define/implement missing refund allocation and notification operational handling,
   preserving uncertainty/ownership/financial guards. Do not widen live admission early.
4. Prepare the CloudPanel-compatible integration deployment separately, retaining existing
   sites/proxy/Redis. Run staging as soon as useful integration testing needs it—not as
   a claim the application is nearly finished. Require snapshot/rollback before changes.
5. Obtain only the external setup needed for the next executable test (privately). Resolve
   fiscal/gateway launch obligations before claiming feature completeness or handover.

This review is a targeted source inspection, not an exhaustive security certification or
fresh execution of every historical suite. Whole-application final acceptance remains open.

## Verification for the accompanying address-book change

- Whole-repository typecheck and storefront production build passed.
- Focused validation tests cover configured non-Saudi countries, missing/unsupported
  countries, empty configuration, allowlisted writes and malformed/oversized fields.
- Focused production storefront browser check against the existing local native backend
  passed in EN/AR: real customer registration/session, configured-country create/edit/
  remove, forged unsupported-country rejection with original value retained, and automated
  WCAG checks. Created uniquely named development test customers; no provider or money
  calls. This is not the full cart/purchase customer regression and does not establish
  multi-market deployment acceptance. Logs: `.local/gap-review-*.log`.

## Saved-address checkout follow-up

[Saved-address checkout](SAVED-ADDRESS-CHECKOUT.md) is implemented and locally verified
against actual disposable Medusa in EN/AR, including ownership rejection, native tax
calculation and delivery-confirmation invalidation. The queue above records the review's
original sequence; do not count this implementation as still missing. Full purchase/
history/returns acceptance, shared abuse controls and account changes remain open.

## Full account/cart regression follow-up

The maintained `scripts/test-customer.mjs` passes EN/AR against production Next.js and
disposable native Medusa without the fixed `bubbles-olive`/obsolete redirect assumptions.
Cart transfer/item retention, address ownership, saved checkout, logout/no-JS login and
responsive/accessibility checks pass. [Exact scope](CUSTOMER-BROWSER-REGRESSION.md).
Populated-order lifecycle UI and paid purchase-to-history remain unaccepted, not skipped.

## Latest reassessment / populated order UI

Basic populated native history/detail and owner/other/anonymous/no-JavaScript browser
checks now pass in EN/AR. Shipment/return/refund execution UI and paid purchase-to-history
remain open. The master report re-evaluates stale factors from delivered customer,
scheduling, notification and onboarding work: **about 60%**, planning range **55–65%**,
59.7-point index with unchanged weights. The original 50% baseline above is historical,
not a separate current score. No external or fiscal obligations were removed.

## Shared authentication guard follow-up

The backend now has shared native PostgreSQL quotas for password login/registration and
customer completion, with direct API coverage, alternate-path closure, bounded bodies,
expiry and fail-closed behavior. [Contract and evidence](AUTHENTICATION-ABUSE-PROTECTION.md).
The frontend per-process guard is no longer the only available protection when the new
backend flag is enabled. Trusted end-client-IP/edge control, public rollout, monitoring
and account-change coverage remain open; socket-peer limits behind Next are shared.
No VPS change or production security sign-off is implied. Overall estimate remains about 60%.
