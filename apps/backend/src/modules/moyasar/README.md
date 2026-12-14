# Unregistered Moyasar development adapter

Medusa lifecycle implementation over `src/integrations/moyasar`. Not included in medusa-config.ts: adding credentials does not register or activate this adapter. No migrations, provider calls or merchant configuration mutations at this checkpoint.

Implemented in code, not runtime-accepted:
- Initiation uses Medusa's generated payment-session ID (confirmed against installed Medusa 2.23.2 createPaymentSession source), backend amount/currency, fixed installation callback and generated provider payment UUID. No caller callback or payment ID accepted.
- HMAC binds checkout fields and Medusa session ID; rejects changes to signed references/amount/currency/checkout secrets. Separate random installation bindingSecret required, minimum 32 characters. Preserve it to reconcile existing sessions; rotating keys/callbacks intentionally blocks existing sessions pending reconciliation.
- Server retrieval verifies payment ID/amount/currency before status mapping, capture, void or refund. No browser success flag authorizes payment. Raw provider responses are not returned in session data. Scoped intent client_secret remains browser-visible by necessity and must not be logged.
- Changed-amount updates fail closed, requiring safe cancellation and a new session. Cancellation refuses settled/in-progress payments, verifies void/cancel outcome, and propagates unknown network outcomes rather than silently discarding a session.
- Capture checks current status; refund allows one refund only and requires reconciliation after an uncertain write. No blind monetary mutation retry.
- Webhook handler deliberately returns not_supported for everything. No unauthenticated webhook can complete a cart through this adapter.

## Release blockers

Authenticated durable webhook ingestion/event replay handling, persisted session/provider ownership bindings, idempotent creation and reconciliation for orphan intents, multi-process locking and concurrent capture/refund controls, region registration/activation, supported method configuration, storefront form/callback and safe cart completion, full mock and provider sandbox verification. HMAC alone is not a durable uniqueness/ownership ledger and does not replace these gates. No claim of replay safety or complete concurrency protection.

Installed Medusa CapturePaymentInput does not contain a capture amount; this implementation requests full capture only. Partial capture must be explicitly blocked at the merchant/order layer before exposing capture controls. Provider one-refund restrictions and exact capture/refund response semantics need sandbox verification. Callback has no cart query: a future return route must recover owned checkout context using a safe server-side mechanism, not trust browser payment IDs.

No runtime tests have run, per deferred server-testing policy. Required test cases include tampered/signed-field substitution, wrong payment identity/amount/currency, duplicate payment reuse across sessions/carts, paid/authorized/refunded/voided mappings, cancellation races, timeouts after writes, partial captures/refunds, duplicate concurrent operations and secret-safe logs. Do not enable the provider before these release blockers are resolved.
