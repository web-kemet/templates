# Order-to-refund integration: local acceptance checkpoint

## Outcome

The existing native checkout/capture, selected shipping, customer-owned return intake, merchant inspection, partial-refund accounting and unified customer-lifecycle notification paths are exercised together by the regional native fixture. No parallel notification framework or demo frontend was added.

The initial audit of the older full-refund email worker suggested missing partial-refund delivery. The broader trace found that the unified lifecycle worker already covers it. The proposed duplicate path was discarded. The actual product fix requires native refund status `succeeded` before emitting a refund-recorded notice; pending/failed/canceled records cannot qualify.

## Verified locally

- [x] Original signed merchant checkout and native capture; original account remains pinned after current selection/credential rotation.
- [x] Native selected shipping and shipped-order eligibility; lifecycle event projection includes the sent event.
- [x] Customer-owned return request, replay/ownership checks, merchant approval and inspection.
- [x] Inspected-unit refund, reserved unknown outcomes, accounting-crash recovery and unchanged inventory/payment/capture records.
- [x] Customer order service exposes processing, review, accounting-pending and recorded states as appropriate.
- [x] Unified lifecycle worker consumes actual return/request/accounted refund events through the real Medusa notification module and Brevo adapter; only external HTTP is synthetic.
- [x] Original order resource and recipient; refund notice identifies recorded refund/currency and explicitly does not promise bank settlement timing.
- [x] One durable notice per event under concurrent/repeated ticks, including separate Moyasar partial refunds on one order.
- [x] No refund notice before accounting commits or for receipt-less uncertain refunds.
- [x] Lost email response leaves an unknown notice and is not automatically resent.
- [x] Rollout cutoff does not replay the earlier shipment; overlapping legacy notices are disabled while unified lifecycle delivery is enabled.
- [x] Actual native event query tested with read-only refund-status projections: pending/failed/canceled excluded, succeeded included. No invalid monetary test rows written.

## Evidence

- Backend build: PASS — `.local/order-journey-build.log`.
- Repository typechecks, 4/4: PASS — `.local/order-journey-typecheck.log`.
- Notification/email/order-operation focused tests, 36/36: PASS — `.local/order-journey-focused.log`.
- Full native schema/lifecycle suite: PASS — `.local/order-journey-native.log`; detailed integrated assertions in `.local/checkout-native-schema-merchant-selection.log`.
- Production dashboard browser suite, including EN/AR/TR return/refund actions: PASS — `.local/order-journey-browser.log`. This uses synthetic admin responses, not the native database used by the service fixture.

The existing fixture `scripts/fixtures/native-regional-partial-refunds.cjs` contains the added integration assertions. It runs within `node scripts/test-checkout-native-schema.mjs` after a backend build. Generated logs are ignored and are not release artifacts.

## Remaining acceptance — do not conflate layers

- [ ] One connected browser journey using storefront customer authentication, merchant dashboard authentication and the same native backend/database. The current service fixture and dashboard browser suite do not establish this. `scripts/test-customer-order-browser.mjs` requires a private installed test-order fixture; it was not run or bypassed here.
- [ ] Actual provider sandbox payment/refund behavior and original merchant account eligibility.
- [ ] Actual Brevo acceptance and mailbox receipt after secure sender/domain configuration. Synthetic HTTP does not prove deliverability.
- [ ] Deployed origins/authentication, trusted edge, persistent storage, recovery and load acceptance.
- [ ] Verified off-host backup and rollback before any VPS work; VPS remains paused.

Use the existing unified lifecycle configuration in `.env.example`: explicit `CUSTOMER_LIFECYCLE_EMAIL_ENABLED` and UTC `CUSTOMER_LIFECYCLE_EMAIL_START_AT`, verified email-provider configuration and store name. Keep legacy shipment/refund notice flags off. Native original-payment receipts retain their separate configuration. Do not put secrets in Git or chat. Accounts/keys/DNS are deferred until immediately before connected staging.

## Progress interpretation

Overall estimate remains about **60% (55–65% uncertainty range)**. This checkpoint closes a notification eligibility defect and adds concrete cross-service evidence; it does not close connected browser, real-provider, deployment or recovery acceptance. Next work should close the shared-backend browser gap using existing application flows, rather than add another provider-specific refund feature or parallel harness.
