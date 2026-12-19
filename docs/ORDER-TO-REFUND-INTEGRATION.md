# Order-to-refund integration: local acceptance checkpoint

## Outcome

The existing native checkout/capture, selected shipping, customer-owned return intake, merchant inspection, partial-refund accounting and unified customer-lifecycle notification paths are exercised together by the regional native fixture. No parallel notification framework or demo frontend was added.

The initial audit of the older full-refund email worker suggested missing partial-refund delivery. The broader trace found that the unified lifecycle worker already covers it. The proposed duplicate path was discarded. The actual product fix requires native refund status `succeeded` before emitting a refund-recorded notice; pending/failed/canceled records cannot qualify.

## Shared-backend browser milestone (now verified locally)

The opt-in `CHECKOUT_SHARED_BROWSER=true node scripts/test-checkout-native-schema.mjs` path reuses the existing disposable schema and native regional payment fixture. Build the backend first (`pnpm --filter @bubbles/backend build`). It adds one fresh native captured/shipped Moyasar test order, mounts Medusa's actual Express/API loaders with the same container/database, and runs **unmodified production-built storefront and dashboard adapters** against that backend. Only the provider HTTP transport is synthetic; neither API routes, bearer authentication nor dashboard data are mocked.

The browser performs customer password login, an owned order return request, merchant password login, recording the request into the physical workflow, approval, damaged-unit inspection and an original-account 11-of-22 partial refund. Customer pages then show the recorded refund in English and Arabic; anonymous detail access is rejected. Native assertions verify exactly one refund POST, 11 recorded accounting units, unchanged stock/payment/capture rows, and four accepted lifecycle notifications (request, approval, inspection, refund) through the actual Medusa notification module and synthetic Brevo HTTP.

This found and fixed a real dashboard login defect: inherited `no-referrer` metadata prevented the same-origin native login POST from satisfying its Origin check. The login page now uses `same-origin`, preserving the existing CSRF checks and suppressing cross-origin referrers. A forged cross-site login POST is still rejected with 403 in the connected test.

Owner-confirmation throttling is **not bypassed**: the browser respects the existing shared maximum of five attempts per 15 minutes, at least one minute apart. EN/AR/TR return/refund pages now explain that restriction. This means the opt-in suite takes roughly 8 minutes, including sequential production frontend builds and real cooldown waits. Credentials and publishable test-key material are generated/held only in ignored disposable files; servers and the database are shut down afterward. No `.env`, existing server or VPS is used.

This is **post-purchase** browser acceptance: original payment/capture and selected shipment are prepared by the native fixture, not entered through browser checkout/shipping forms. It does not establish connected provider settlement or deployed TLS/edge security.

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

Latest shared-backend increment:
- Opt-in full native/shared-backend production-browser run: PASS — `.local/shared-journey-native.log`; connected browser/native assertions in `.local/checkout-native-schema-merchant-selection.log`, frontend build logs in `.local/shared-order-browser.log`.
- Repository typechecks 4/4: PASS — `.local/shared-journey-typecheck.log`.
- Focused tests 40/40 (including native merchant login flow): PASS — `.local/shared-journey-focused.log`.
- Broader EN/AR/TR production-dashboard browser suite: PASS — `.local/shared-journey-dashboard-browser.log` (synthetic admin adapter, separate from the connected browser run).

Earlier service-integration checkpoint:

- Backend build: PASS — `.local/order-journey-build.log`.
- Repository typechecks, 4/4: PASS — `.local/order-journey-typecheck.log`.
- Notification/email/order-operation focused tests, 36/36: PASS — `.local/order-journey-focused.log`.
- Full native schema/lifecycle suite: PASS — `.local/order-journey-native.log`; detailed integrated assertions in `.local/checkout-native-schema-merchant-selection.log`.
- Production dashboard browser suite, including EN/AR/TR return/refund actions: PASS — `.local/order-journey-browser.log`. This uses synthetic admin responses, not the native database used by the service fixture.

The existing fixture `scripts/fixtures/native-regional-partial-refunds.cjs` contains the added integration assertions. It runs within `node scripts/test-checkout-native-schema.mjs` after a backend build. Generated logs are ignored and are not release artifacts.

## Remaining acceptance — do not conflate layers

- [x] Local post-purchase browser journey using storefront customer authentication, merchant dashboard authentication and the same native backend/database. Verified by the new opt-in path above. The separate `scripts/test-customer-order-browser.mjs` remains an installed-target check requiring its private fixture; it was not bypassed.
- [ ] Browser checkout/payment and merchant shipment entry against a connected staging installation. Native fixture preparation is not browser acceptance of those steps.
- [ ] Actual provider sandbox payment/refund behavior and original merchant account eligibility.
- [ ] Actual Brevo acceptance and mailbox receipt after secure sender/domain configuration. Synthetic HTTP does not prove deliverability.
- [ ] Deployed origins/authentication, trusted edge, persistent storage, recovery and load acceptance.
- [ ] Verified off-host backup and rollback before any VPS work; VPS remains paused.

Use the existing unified lifecycle configuration in `.env.example`: explicit `CUSTOMER_LIFECYCLE_EMAIL_ENABLED` and UTC `CUSTOMER_LIFECYCLE_EMAIL_START_AT`, verified email-provider configuration and store name. Keep legacy shipment/refund notice flags off. Native original-payment receipts retain their separate configuration. Do not put secrets in Git or chat. Accounts/keys/DNS are deferred until immediately before connected staging.

## Progress interpretation

Overall estimate remains about **60% (55–65% uncertainty range)**. The local post-purchase shared-backend browser milestone is now closed, including a login defect fix and actual native notification integration. Browser checkout/shipment entry, real-provider, deployment and recovery acceptance remain open. Next work should prepare the existing flows for connected staging and resolve concrete launch-scope gaps, rather than add parallel adapters or represent synthetic payment transport as processor acceptance.
