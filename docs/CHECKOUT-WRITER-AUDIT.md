# Checkout writer audit — Medusa 2.23.2 development checkpoint

Source review only. **No runtime/security/concurrency acceptance was executed.** Both
release gates remain false; the new admin guard is inert in this release. Eleven
ledger migrations are unapplied. No user credentials/action needed for continued work.

## Findings and enforcement added

Native admin APIs include payment-collection mark-as-paid and session creation,
payment capture/refund, order payment-session authorization, order edits and draft
order transitions. They cannot be assumed to enter the custom Store handoff path.

A source-gated admin middleware now classifies orders/draft-orders/order-edits,
payments and payment-collections. It resolves payment -> collection -> cart and
order -> order_cart relations server-side, not from a caller's claimed cart ID.
It refuses native NOWPayments provider creation/authorization/capture/refund paths,
even if a caller supplies another URL order alongside a NOWPayments body session ID.
For supported mapped noncrypto writes it uses the SAME cart Redis queue, persistent
DB barrier and finish/disconnect/watchdog lifecycle helper as Store writes. It resolves
the resource relation again after admission, then rejects any frozen checkout cart.
That covers native mark-as-paid/collection changes for protected carts as well.

**Intentional development restriction:** standalone/native administrative writes that
cannot resolve exactly one cart fail closed when the coordination source gate is
opened. Root creation and bulk/unknown identity paths are not broadly enabled. Native
writes on a frozen cart's linked order are blocked, including fulfillment-like nested
mutations; M6 must implement reviewed operation-specific paths rather than lift this
check globally. This is NOT accepted compatibility with every native admin workflow
or a finalized merchant operations policy. Current merchants are unaffected because
the source gate is false. Read routes and payment setup/diagnostics are unchanged.

## Reviewed paths

| Surface | Source finding / treatment |
| --- | --- |
| Store cart root/nested items, promotions, customer assignment, taxes, shipping, complete | Current parser maps cart ID to lane; frozen cart rejects direct mutation; custom completion uses the lane internally |
| Store collection creation / session creation / client-data update | Creation maps body cart ID; existing collection maps/rechecks native cart relation; direct NOW provider session creation blocked |
| Admin collection session / mark-as-paid / collection mutation | New guard resolves collection/provider/cart and blocks NOW/frozen bypass; supported other-provider mapped requests share lane |
| Admin payment capture / refund | Provider inspected before dispatch; NOW explicitly denied, not falsely reported captured/refunded |
| Admin order session authorization | Body session inspected independently of URL order; non-NOW session must map to same order cart; NOW native authorization denied |
| Admin order / draft-order / order-edit mutations | Known order identity maps/rechecks order_cart; frozen cart writes blocked; standalone/bulk unsupported when gate opens |
| Custom handoff / completion | Acquire same cart lane directly; do not reenter outer HTTP admission; native internal workflows have their own locks |
| Custom reconciliation job | Only current custom job is evidence reconciliation; source review found ledger/inbox/observation writes, not cart/order transitions |
| Custom subscribers | No custom subscribers directory currently exists; adding a subscriber requires a new write-path review |
| Seed/provisioning scripts | Catalog/inventory/setup writes exist; maintenance-only, not a permitted production refresh/reseed while checkout writers are live |

## Trusted authorization context

Installed payment module creates session context as `{ idempotency_key: session.id,
...input.context }` and authorization context as `{ idempotency_key: session.id,
...context }`. The later spread can override the default. Framework defaults alone
are not a trust boundary for arbitrary server callers.

Reviewed Store create-session route supplies provider/data/customer ID, not arbitrary
caller context. The custom handoff calls createPaymentSessionsWorkflow with only a
server-configured provider and server-resolved collection. Custom fresh verification
passes a server-loaded session ID. Pinned native complete-cart authorizes its loaded
session without forwarding shopper context; the module injects its session identity.
The new native admin guard blocks alternate NOW authorization paths. This source
finding is NOT an integration test. Future custom workflows must never forward
shopper-supplied context/idempotency keys or treat signed public session data as proof
of which cart is being completed. The adapter's signed ownership/context match remains.

## Still outside coverage — release blockers

- Secondary claim/exchange/return/order-change HTTP identities are mapped by the
  follow-up below; their native operational semantics and runtime behavior remain unaccepted.
- Generic module services, workflows called by scripts, third-party plugins, workflow
  continuations, native/custom events and direct DB operations can bypass HTTP guards.
- Catalog/pricing/promotion/tax/shipping configuration and inventory changes can race a
  checkout; cart financial snapshots detect some changes but are not universal fencing.
- Hooks can mutate or continue after HTTP response finish. Sharing the request lifecycle
  helper does not prove every workflow has stopped when a barrier is released.
- Secret/admin auth middleware ordering, route matching/body validation timing, real
  graph relations, provider/session DTO shapes and administrative workflow compensation
  require deployment fixture acceptance. Authentication is Medusa's existing /admin
  boundary; this guard is not a substitute for merchant authorization/rate limits.

Do not mark broader-writer coverage complete or lift source gates based on this audit.
Next development should cover remaining secondary order resources and explicitly
review internal/background operation admission, followed by recovery/retention and
future provider module wiring. No SQL row clearing, automatic retries or new payment
operations were introduced.


## Follow-up: secondary order-resource HTTP mapping

Source inspection confirmed the installed native graph identities/prefixes:

| Admin family | ID prefix | Graph entity -> native parent |
| --- | --- | --- |
| claims | claim_ | order_claim.order_id |
| returns | return_ | return.order_id |
| exchanges | oexc_ | order_exchange.order_id |
| order-changes | ordch_ | order_change.order_id |

The source-gated admin guard now maps nested writes in these families to their native
parent order, then through order_cart to the SAME cart admission lane. Root creation
uses the validated shape of body order_id; an existing resource never trusts that body
field as its parent. Missing/ambiguous/invalid native relations fail closed. The full
chain is resolved again after admission and must still select the original cart.
Frozen checkout cart checks then reject dispatch. Standalone/bulk/unknown contexts
remain intentionally unsupported while this development coordination gate is open.

Supported top-level body references (order_id, claim_id, return_id, exchange_id,
order_change_id, payment_collection_id and payment_session_id) are independently
resolved and must agree with the primary cart, both before and after waiting for
admission. NOWPayments sessions remain denied on native authorization paths. This
closes a source-level URL-only assumption; it is not proof that every nested native
request field or plugin-owned reference has been validated. Nested item/action IDs
still rely on native workflow validation and need cross-order fixture acceptance.

This follow-up does NOT enable claims, returns, exchanges, refunds, stock changes or
M6 merchant operations for crypto orders. No operation was invoked. Existing merchants
are unchanged because the source gate stays false. The same default /admin authentication
boundary still applies; route middleware ordering is not considered runtime-verified.
Deferred mapping/relation fixtures authored, not executed. No schema or migration added.

Internal module calls, native workflow continuations, third-party subscribers/plugins,
configuration/inventory races and post-response work remain outside universal fencing.
No decorator, module override or event subscriber was installed to claim otherwise.


## M5 bounded development closure — supersedes earlier remaining-work snapshots

- [x] Cooperative first-party internal cart admission helper uses the shared Redis lane
  and persistent DB barrier, rejects frozen carts/reentrancy and revokes settled context.
  Demo seed/account scripts reject production or configured payment-processing flags.
- [x] Disabled staff maintenance route provides audited assessment, narrow recorded-success
  uncertain-barrier release and approved-policy preview/apply retention (100 finished,
  unoccupied barrier rows maximum). No retry/adoption/unfreeze/payment mutation.
- [x] Append-only operational audit migration generated, NOT applied; downgrade refuses
  populated audit evidence. **Current total: twelve unapplied payment-ledger migrations.**
- [x] Explicit single payment-module descriptor preserves Stripe and conditionally imports
  ledger + locking for NOW. Both source gates false; NOW remains unregistered.
- [x] Workspace typechecking and backend build passed; closure pure/mock fixtures authored
  but NOT run. No migration application, provider/deployment action, keys or ZIP refresh.
- [ ] M5 release acceptance remains incomplete. Cooperative helpers are NOT universal
  native/plugin/background/catalog/config/inventory transactional fencing. Such writers
  require reviewed isolation/coordination and concurrency proof before activation; return
  any uncovered path for engineering, never replace this blocker with a build result.
- [ ] Follow the single [M5 staging acceptance handoff](M5-STAGING-ACCEPTANCE.md).
  Runtime/security/provider/restore/real S3/CDN acceptance is deferred. No action needed
  during development closure. M6–M9 remain future slices; approved demo unchanged.
