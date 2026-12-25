# Customer editor: rejected and uncertain save recovery

This slice repairs the existing merchant customer editor; it does not add customer
account permissions, staff, a second address book or another customer subsystem.
The agent connector stays on hold and staging is untouched.

## Concrete defects and corrections

- Previously every failed profile/address edit redirected back with only `result=error`,
  losing submitted text. The existing authenticated action now returns bounded
  known-field recovery state for the submitted form on rejection instead.
- Conflicts, validation/known rejections and unconfirmed outcomes are distinct.
  Unknown responses explicitly warn that the change may already have saved, link
  to saved customer details in a new tab and warn against creating a duplicate
  address without checking. No automatic replay or rollback claim.
- Fields have native-compatible limits: profile names/company 200, phone 80;
  addresses use the existing native 100/200/300/40/8/80-character limits. Duplicate,
  missing, file-valued, oversized and disallowed control-character inputs fail
  before writes. Identity, revision shape, required address fields, confirmation
  and exact address-deletion confirmation are checked before dispatch. Native
  ownership, supported-country, normalization, revision and workflow checks remain
  authoritative and unchanged.
- Email, passwords, account/marketing/default-address flags, metadata and arbitrary
  fields are never included in write/recovery state. Customer email changes remain
  prohibited. Authentication precedes form processing; previous submitted state
  is not trusted as a source of customer edits.
- Feedback receives focus; locally detected errors link marked visible fields.
  Pending fieldsets prevent editing/repeated submission while the action runs;
  the confirmation checkbox is reset after rejected/uncertain attempts. Confirmed
  success still redirects/reloads the native snapshot and all form revisions.
- The success banner disappears when a new edit begins. Rejected address deletion
  opens its disclosure so feedback is visible even without JavaScript.
- Editor and detail read failures now have localized retry controls; unavailable
  editor data exposes no write forms. Country choices and detail addresses display
  localized country names using the existing reference-name helper, not machine
  codes or translations of merchant-entered address text.
- Existing customer privacy/no-store/noindex and same-origin edit form origin
  protections are preserved; neither native auth nor origin checks were bypassed.

## Verification and evidence boundaries

- Dashboard typecheck and all three sequential backend/dashboard/storefront
  production builds pass.
- Six new passing tests exercise actual transpiled form/action modules with synthetic
  auth/admin/Next effects: native limit/command parity, all four operations,
  protected-field exclusion, bounded retention, auth-first processing, invalid
  no-write cases, conflict/known/uncertain outcomes and confirmed-success redirect.
- The combined 44-test regression passes and covers those six checks, existing native customer
  command/route/privacy tests, content/media native/action behavior, Blog/product/
  discount save actions and dependency compatibility. These command/route tests do
  not establish native customer PostgreSQL workflow or concurrency acceptance.
- The focused production customer browser fixture passes and exercises actual pages,
  components and server actions with a synthetic authenticated admin adapter.
  Its state is persisted only in a disposable fixture file so read/action bundles
  observe the same synthetic revisions. It is not a replacement production store.
  Coverage: EN/AR/TR editor read retry, profile/address create/update/delete,
  stale forms, exact deletion confirmation, rejected/uncertain text retention,
  address-create uncertainty, focus, pending controls, protected-field absence,
  country names, stale-success removal, mobile/RTL/axe and no-JavaScript save,
  uncertain profile recovery and visible rejected deletion feedback. Existing
  directory/detail search/pagination/privacy/exact-accounting checks remain.
- The full 41-route production dashboard browser fixture also passes as a separate
  regression with
  synthetic admin transport. Neither browser fixture proves deployed login,
  durable persistence, provider delivery or whole customer/order acceptance.

## Remaining scope

Only the submitted form is retained on a rejected/uncertain response; this is not
cross-form draft storage or idempotent address creation. Copy work before reloading,
closing the page or replacing its saved baseline. Account permissions, native
customer workflows and default-address behavior were not broadened or rebuilt.

Order/shipping/return/refund screen-by-screen review remains next, including
uncertain outcomes, safe retry and no-JavaScript forms. Broader security/privacy/
HTTP isolation review and data-preserving release/rollback planning remain open.
No deployment, provider/VPS mutations, spending or score change; F01/F04 remain open.
