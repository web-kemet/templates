# Order, shipping, return and refund screen recovery

This is a bounded review/correction of the existing merchant screens, not a new
order subsystem or a change in payment/stock authority. The agent connector stays
on hold. No staging/VPS/provider mutations, deployment or spending.

## Reviewed paths and corrections

- Order review/request and whole-order manual dispatch (`/orders`), delivery
  recording (`/orders/lifecycle`), selected-item shipments, review decisions,
  physical returns/inspection/restock, partial-refund preview/execution and both
  full/partial refund status reconciliation.
- Unavailable order/return/refund lists now have localized retry panels instead of
  dead-end text. They do not pretend an unavailable read is an empty history or
  expose mutation forms without the required data. A loaded empty return list
  has its own message. Preview retains its existing recalculation/back controls.
- Mutation results have a focused EN/AR/TR notice. Each returned page render gets
  a fresh notice identity so repeated identical results can receive focus too.
  Unconfirmed results explicitly allow that the write may already have committed,
  link to a clean current-history read and prohibit uncertain refund resubmission.
  Checking the original refund status remains a distinct reconciliation action,
  not another execution. No automatic replay or rollback claim was introduced.
- Confirmed result feedback disappears when another order mutation form is edited
  with JavaScript. Restock success now says **restocked**, not merely that a
  no-stock-change physical-return record was saved. Delivery error copy no longer
  claims the write definitely failed.
- Shared pending fieldsets disable editable controls, credentials and confirmation,
  not only submit buttons. Existing native forms/actions and submit controls are
  retained. Password/MFA browser bounds are consistent across the reviewed forms;
  credentials are never returned in form state or placed in result URLs.
- After submission the page reads the current native snapshot. Password and
  confirmation must be entered again; selections/quantities must be reviewed
  against that snapshot. This deliberately does **not** preserve an old execution
  proposal for replay with a fresh command or revision. Native ownership, revision,
  shared owner-step-up budgets, command receipts and money/stock barriers are
  unchanged. Disabled fields are a UI aid, not a concurrency guarantee.
- Selected-shipment transport preflight rejects blank, fractional, scientific,
  negative, oversized, duplicate or mismatched line quantities. At most 100 distinct
  lines and 1,000,000 units per line, matching the native command bounds; zero rows
  are excluded and an all-zero selection is rejected before native dispatch.
- Physical-return preflight bounds hidden JSON to 16,000 characters/100 native-shaped
  line/quantity pairs and rejects extra fields or duplicates. Inspection requires
  both explicit integer disposition quantities and their exact sum; missing values
  are no longer silently converted to zero by `Number(null)`. Native checks still
  decide eligibility and the currently allowed quantities.
- All order routes now share same-origin response referrer policy, private/no-store
  and noindex/nofollow headers; the order root also has matching referrer metadata.
  This preserves native no-JavaScript form origins without leaking order paths to
  external destinations or weakening authentication/CSRF validation.

## Preserved business boundaries

Return request/decision/inspection, restock and refund remain separate actions.
There is still one original shipping point, not a multiwarehouse/carrier platform.
Refund commands do not accept browser-provided amounts, alternate accounts or
providers. Original paid discount/tax allocation and explicit shipping reimbursement
remain in the existing native allocator/preview; no new calculation path was added.
An uncertain provider refund remains reserved/reviewable and is never treated as a
safe automatic retry. This slice grants no live payment authority.

## Local evidence and limits

- Nine focused tests exercise actual form preflight and actual transpiled page/
  component inline server actions, including all rendered action authentication,
  outbound command shape/no amount or account injection, native policy parity,
  100-line/max-ID boundary fit, missing-inspection refusal, unknown outcomes,
  restock success and full/partial reconciliation-only bodies. Rendering, admin,
  auth and Next effects are synthetic; these are not browser/database acceptance.
- Existing native order/refund regressions include actual disposable PostgreSQL
  review-intake atomicity/replay/immutability, native policy/route fail-closed checks,
  allocation conservation and provider-evidence/reconciliation refusal checks.
  Most dispatch/return/refund checks here are policy/transport tests, not a rerun
  of the full native checkout/return integration fixture.
- The combined regression includes these plus customer, content/media, Blog,
  product, discount and dependency-compatibility checks. Exact final results are
  recorded in the closeout below; no product score is awarded for test counts.
- The expanded full production dashboard fixture uses actual layout/proxy/routes/
  components/actions and a synthetic admin adapter. It covers EN/AR/TR read retry,
  headers, pending fields, focused unknown outcomes, cleared password/confirmation,
  mobile/RTL/axe and writes committed in the fixture before losing their response:
  delivery, selected shipment, restock and partial refund, followed by status-only
  refund reconciliation. Existing request/approval/inspection, stale-write,
  discount/tax-inclusive preview, explicit shipping, provider-limit and native
  no-JavaScript flows remain. Added no-JavaScript rejected root/return submissions
  keep native origin validation intact. The adapter is not a production store and
  no live provider or deployed authentication acceptance is claimed.

## Closeout

- Dashboard typecheck: PASS.
- Sequential backend/dashboard/storefront production builds: 3/3 PASS.
- Combined focused/native/customer/content/product/Blog/discount/dependency
  regression: 78/78 PASS, including nine new order-screen tests and the existing
  25 native order/refund checks.
- Expanded 41-route production dashboard fixture: PASS, including repeated-result
  focus, stale-success removal, lost-response histories and no-JavaScript order/
  return/refund flows. Only the admin transport is synthetic as described above.
- Final logs (ignored local evidence): `.local/order-recovery-types-final.log`,
  `.local/order-recovery-build.log`, `.local/order-recovery-regressions-final.log`,
  `.local/order-recovery-browser-final.log`.

## Still open

Broader application security/privacy/HTTP isolation review and data-preserving
release/rollback planning remain locally feasible work. Whole-product F01/F04,
real provider sandbox behavior, connected checkout/shipment entry, target durable
storage, worker/restart/recovery/load, fiscal/legal issuance and the original VPS
CSV defect remain separate acceptance gates. The earlier shared-backend post-
purchase evidence is described in [order integration](ORDER-TO-REFUND-INTEGRATION.md);
this UI recovery run does not repeat or broaden that evidence. No staging or
63.5/100 planning-score change.
