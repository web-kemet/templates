# Native Moyasar provider (test checkout reference)

Derived from official `moyasar/medusa-plugin-moyasar` at
`738e37710c964f262fc3bf8f3c11bf61cf0378c6` (MIT; LICENSE retained).
Source is vendored because the advertised npm package was unavailable during audit.

Local changes use the bounded integration client, signed native session projection,
fixed callback, native session metadata, server-retrieved webhook state, independent
webhook authentication, strict amount/currency binding, conservative cancellation,
one-refund restriction and no raw card/provider response persistence. Writes are not
automatically retried. Unknown outcomes need reconciliation, not blind resubmission.

See `docs/NATIVE-MOYASAR-CHECKOUT.md` for the test-only registration, evidence and
remaining release gates. This is not merchant saved-account activation.
