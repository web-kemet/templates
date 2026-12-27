# Merchant Saudi e-invoicing onboarding

Merchant route: `/<locale>/settings/invoicing` (English, Arabic, Turkish).
It is linked from Settings and from the Saudi country-tax guidance. This connects
the existing encrypted identity/enrollment services to the actual merchant dashboard;
it is not another storefront or a provider-credential upload demo.

## Merchant workflow

1. Prepare a device using registered business, VAT, branch/address/activity and device
   details. Standard/simplified/both invoice types are explicit. Group VAT registration
   requires the existing ten-digit branch identifier rule. An idempotency key binds
   repeated identical preparation to one immutable identity.
2. If the installation operator enables authority simulation enrollment, obtain the
   six-digit code from the authority simulation portal and submit it once. The code,
   password and MFA code are used in memory only. An existing durable dispatch intent
   prevents repeated enrollment, including concurrent requests and lost responses.
3. Reload saved status after an uncertain response. The UI locks further writes until
   reload; dispatching/unknown/authentication-failed states require reconciliation,
   not a resend. Rejected requests are not automatically retried either.
4. Permanently retire a device with explicit consent and fresh password/MFA. Retirement
   removes primary-row private-key ciphertext and any stored enrollment token/secret
   through the existing database retirement trigger. It cannot erase backups, revoke
   authority-side certificates, or automatically replace an identity.

Preparation/retirement have immutable actor history; enrollment requests record the
requesting owner before entering the existing durable dispatch path. No raw CSR,
private key, encrypted envelope, certificate token or enrollment secret is projected
to the merchant page. History is bounded at the existing 100-device limit.

## Operator wiring

Apply the normal backend module migrations, including ZATCA migration
`Migration20261228000100`, before using the page. The normal backend config already
loads the ZATCA module. No database reset or history rewrite is required.

- `SAUDI_FISCAL_SETTINGS_ENABLED=true`: allow the installed single owner to manage
  simulation identities. This has its own flag and does not require enabling payment
  draft editing.
- `SAUDI_FISCAL_SIMULATION_ENROLLMENT_ENABLED=true`: additionally allow the explicit
  OTP enrollment operation against the fixed authority **simulation** endpoint.
  Leave false until authority access is intended.
- Existing owner provisioning uses `GATEWAY_SETTINGS_OWNER_IDS`; encrypted storage
  uses the existing `PAYMENT_INSTALLATION_ID` and credential keyring. These names
  are internal installation settings, not merchant-facing concepts or shared accounts.
- Existing canonical `MERCHANT_DASHBOARD_ORIGIN`, native owner Bearer authentication,
  session fencing, fresh password/native MFA and database-backed stepup throttling
  apply. Cookie-only calls, machine keys and browser cross-origin writes cannot manage
  fiscal credentials. The POST body is limited to 8 KiB.

The flags are included in root/backend/deployment env examples and the Compose backend
configuration, both false by default. No secrets need to be supplied in chat or Git.

## Scope

This is simulation device onboarding, not production clearance/reporting or legal
invoice issuance. An issued simulation certificate remains pending validation; the
page never claims issuer trust, merchant eligibility or production readiness.
Production onboarding, trusted paid-order/refund document issuance, legal ICV/PIH
sequencing, applicable authority acceptance and target deployment are separate open
work. This feature does not activate payments or issue invoices.

## Local verification

The backend build and dashboard typecheck passed. The native fiscal integration ran
against a disposable full native schema and exercised the real encrypted preparation,
concurrent idempotency, enrollment opt-in, single dispatch, unknown-result recovery,
retirement and immutable audit storage. The existing full dashboard production-browser
journey passed with the new EN/AR/TR onboarding routes/actions, secret resets,
unknown-write lock/reload, unavailable-state recovery, narrow viewport and accessibility
checks. Provider responses in these checks were synthetic; no actual authority
request, production enrollment or deployment was performed.

Protected writes share the existing owner stepup attempt budget: allow one minute
between protected changes; repeated attempts can pause writes for fifteen minutes.
