# Order review decisions — non-executing withdrawal and escalation

Locally implemented/verified for accounted admission orders. Overall approximately 67%, not production-ready. This completes the bounded review-intake decision path, not general payment exception resolution, returns or partial-refund execution.

## Merchant workflow

Orders links to `/[locale]/orders/reviews`, in English, Arabic and Turkish. Each review shows its kind, original request time, current state and immutable decision history.

- **Withdraw** a request no longer wanted, or withdraw a duplicate request. The review ceases to block new eligible shipping commands. This is **not** a successful refund, return, cancellation or delivery. No commerce operation is executed.
- **Escalate** to record that provider or delivery-service follow-up is required. The review remains active and blocking. This records a local follow-up requirement; it does not contact anyone or send a notification.
- A withdrawn request is terminal. A later concern uses a new request from Orders; earlier request/decision records remain intact.
- An escalated request can subsequently be withdrawn if no financial command exists. Repeated same-state decisions and reopening a withdrawn request are refused.

**Financial safety:** if any original merchant refund command exists for the order, withdrawal is forbidden regardless of whether that command is pending, unknown, remotely confirmed or locally accounted. Reconcile the original financial command through its existing evidence path. The decision UI/API accepts no money amount, provider outcome, receipt, success/reset flag or native effect override. Closing a review is never authority to issue another financial request. Admission crypto automatic refunds remain unsupported.

Scope remains the existing `gateway_admission_accounting` review intake; conventional-payment review enrollment and general provider/operator exception handling are not added by this change.

## History and concurrency

Original `merchant_order_operation` records remain append-only. A new append-only `merchant_order_review_event` journal stores actor, stable command identity, review revision, decision, enumerated reason and server timestamp. No passwords, MFA codes, free-form notes or credentials are saved.

The former one-request-per-kind historical uniqueness is replaced with a database-guarded **one active request per kind per order** rule. Native request and decision admission serialize under the existing advisory/order barrier. Up to 100 retained requests per order and 20 decision events per request are permitted; current transitions normally need at most two events. Reads consider the latest 100 accounted orders, and reject oversized history instead of silently editing truncated data.

All cooperating order read/intake/manual-dispatch callers hash the same projected review history. New decisions invalidate old full-dispatch and intake forms. Selected-shipment revisions include decision events; only withdrawn reviews stop blocking stock execution. Escalation never unblocks it. Original quote, accounting, native delivery, fulfillment and stock-effect snapshots remain protected.

Exact same-command replay is read-only and returns the original recorded event. Changed reason/decision/revision under a reused command identity is refused. Different stale commands, terminal transitions and missing reviews fail closed. A forced deferred commit failure rolls back the decision and leaves the review active. No provider, inventory or financial operation is performed or retried by this service.

API reads project review kind/state/times/reasons/history and a financial-command-present flag, not native payment baselines or credentials. GET `/admin/merchant-order-reviews` and POST `/admin/merchant-order-reviews/:id/decision` require merchant access and reject query parameters. POST is capped at 6 KB, requires trusted origin, session fence, throttled fresh password/MFA and explicit non-executing confirmation. HTML uses same-origin referrer policy for secure no-JavaScript Server Actions while withholding order URLs from external referrers.

## Explicit isolated-staging installation

Apply normal migrations. The new journal refuses decisions until the explicit installer records the guard version. Do not point fixture commands at merchant databases or reseed existing installations.

With existing staging merchant/origin/step-up settings and manual-dispatch guards already installed:

```sh
MERCHANT_ORDER_OPERATIONS_ENABLED=true \
MERCHANT_TEST_CHECKOUT_ENABLED=true \
PAYMENT_CHECKOUT_STAGE=isolated-staging \
ORDER_REVIEW_GUARD_INSTALL_CONFIRM=isolated-staging-native-2.23.2 \
pnpm --filter @bubbles/backend exec medusa exec ./src/scripts/install-order-review-staging-guards.ts
```

The installer transactionally upgrades only the exact known full/selected dispatch review-blocking expressions and selected-shipment review revision projection. Unknown function definitions refuse installation. Existing native effects and order/financial/history rows are not rewritten. Current fresh dispatch installers already include the compatible expressions; rerunning the review installer is idempotent. If upgrading legacy partial-dispatch functions, run this review installer after those functions are installed. Never deploy an older blocking-only application binary over the upgraded schema as an implicit rollback.

Then explicitly enable `MERCHANT_ORDER_REVIEW_ENABLED=true`. Disabling it stops new review decisions while committed history remains. This is not production or distributed/load/recovery acceptance.

## Local evidence

`.local/acceptance-6a8a778c-d827-4a26-ac9d-f3b94c5dc9f5/report.json`: all ten local suites PASS, **84 focused tests**, **39 populated Turkish dashboard scenarios**. Release mode correctly returns 2 because deployment is BLOCKED/not run.

- Real native guarded admission order: active cancellation review blocks selected shipping; escalation remains blocking; withdrawal permits freshly revisioned shipping; same-kind new intake preserves both original records. The normal partial shipment → residual reservation → final shipment → split-delivery tests continue afterward.
- Known legacy blocking-only full-dispatch function upgraded explicitly; cancellation review withdrawn; existing full-dispatch/native stock and notification acceptance continues using the new revision.
- Concurrent decision replay creates one event; stale/conflicting/terminal commands reject; deferred crash leaves the review active; mutation/deletion/truncation of decisions refuses.
- Review decisions leave native inventory levels and order financial transactions unchanged.
- Minimal disposable PostgreSQL contract test verifies that a reserved financial command blocks withdrawal and records no decision; this is a defensive state test, not real provider reconciliation acceptance.
- Real production-built pages/proxy/server actions with a synthetic authenticated adapter: EN/AR/TR escalation/withdrawal, wrong-password and stale-tab rejection, retained history, financial-blocked withdrawal options, mobile/RTL/axe and no-JavaScript submission.
- Endpoint unauthenticated rejection, strict decision/authority payload tests, workspace typecheck and all app production builds pass.

No real deployed HTTP login/ownership, provider contact, financial outcome, inbox delivery, target load, restart/restore or legal acceptance is implied. Unknown processor outcomes still require the original supported reconciliation path, never a manual success label.
