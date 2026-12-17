# iyzico Checkout Form API transport (sandbox checkout reference)

Uses the official API contract directly with built-in crypto/fetch; no extra SDK or copied
community plugin dependency. References:
- https://docs.iyzico.com/en/payment-methods/checkoutform/cf-implementation/cf-initialize
- https://docs.iyzico.com/en/payment-methods/checkoutform/cf-implementation/cf-retrieve
- Official IYZWSv2/signature reference: https://github.com/iyzico/iyzipay-node/tree/1ad9c52e99ac40b73cb134624251735d5cec0f1b

Implements fixed test/live API origins, trusted fixed HTTPS callback, exact-byte IYZWSv2
request signing, bounded timeout/body/response, no redirects or blind write retry, exact
basket totals without rounding, no invented buyer identity, and signed initialize/retrieve
and payment-level Refund V2 response verification. Retrieve binds token/session/basket/currency/amount; fraud review
or rejection is never settled. Only allowlisted projections leave the client; raw scripts,
card/buyer data and upstream error messages are not returned. Single-installment and a
limited explicit TRY/USD/EUR/GBP currency set are implementation restrictions, not an
eligibility promise. Checkout destination hosts are restricted by environment.

Initialization is a money-related external write. A future caller MUST reserve a durable
attempt before invoking it and reconcile uncertain outcomes; this transport intentionally
does not claim idempotent issuance. The explicit sandbox native adapter now uses it behind owned handoff and durable
attempt reservations; see `docs/NATIVE-IYZICO-CHECKOUT.md` and
`src/modules/iyzico/README.md`. Inputs must be reconstructed server-side; typed inputs do not prove
ownership. The returned `settled` boolean is not native accounting/admission evidence.

Transport, provider and native projection tests run in `test:payment-connection`.
The disposable native-schema suite also covers native order/auto-capture with API I/O
stubbed. No sandbox/live requests occurred. Remaining: merchant credential-version
activation, deployed hosted handoff/callback acceptance, cancellation, additional refunds/recovery and real
browser/provider acceptance. Do not
activate iyzico based on transport tests or saved credential drafts alone.

Refund V2 (`/v2/payment/refund`) uses the overall payment ID by explicit API design.
The pinned SDK `RefundV2` request and sample define its fields and HMAC ordering
`[paymentId, conversationId]`. Amount/currency/success are additionally checked;
the signature itself does not cover those fields. No write is retried automatically.
The provider reserves the first refund durably; the transport alone is not idempotent.
See `src/modules/iyzico/README.md` for exact limits and contract source links.
