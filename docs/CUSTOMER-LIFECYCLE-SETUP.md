> For merchant-managed customer verification and password-reset delivery, use
> [CUSTOMER-EMAIL-SELF-SERVICE.md](CUSTOMER-EMAIL-SELF-SERVICE.md). The legacy environment
> delivery configuration remains supported; order/lifecycle notices are unchanged.

# Customer lifecycle and shared Brevo setup

Status (2026-12-09): implemented and locally exercised, **not deployed/provider-accepted**.
One merchant account; no staff hierarchy. Customer identities remain native Medusa identities.

## Operator configuration, not merchant passwords

Use root `.env.example` → private root `.env` for `deploy/compose.yaml` (or
`deploy/.env.example` according to the deployment runbook). Per-app local development
uses the corresponding app examples. `.env.example` is the correct filename, not
`.env.exaple`. Never commit secrets or paste them into chat. Keep provider keys and
bridge secrets server-only, never in `NEXT_PUBLIC_*`.

### Obtain Brevo access immediately before staging

1. Create/sign in to the installation's Brevo account and complete its account review.
2. In Brevo's transactional email settings, create an **API key**, not an SMTP password.
   Put it only in backend configuration as `BREVO_API_KEY`.
3. Add a sender and authenticate its domain with the DNS records Brevo supplies.
   If DNS is managed by another person, send them those records, not the API key.
   Wait for Brevo to show verification. Set `MERCHANT_EMAIL_FROM` to that sender's email
   address (plain email, not a display-name string).
4. Select `MERCHANT_EMAIL_PROVIDER=brevo`. Verify Redis connectivity and persistent
   database migrations before enabling authentication email. Review
   [merchant security rollout](MERCHANT-AUTH-EMAIL.md) and
   [provider configuration](NOTIFICATION-PROVIDERS.md).
5. Generate **independent** bridge secrets with `openssl rand -hex 32`, locally.
   `MERCHANT_AUTH_BRIDGE_SECRET` must match in backend/dashboard;
   `CUSTOMER_AUTH_BRIDGE_SECRET` must match in backend/storefront. Do not reuse JWT,
   cookie, provider or payment-encryption keys. Existing installations must use the
   security rollout/migration procedure, not just flip email flags.

Required settings (values must be supplied privately by the operator):

| Setting                               | Meaning                                          |
| ------------------------------------- | ------------------------------------------------ |
| `BREVO_API_KEY`                       | Shared backend transactional provider API key    |
| `MERCHANT_EMAIL_PROVIDER=brevo`       | Native provider selection                        |
| `MERCHANT_EMAIL_FROM`                 | Verified sender email                            |
| `REDIS_URL`                           | Reachable Redis for authentication limits/queue  |
| `MERCHANT_AUTH_BRIDGE_SECRET`         | Independent backend/dashboard secret             |
| `MERCHANT_AUTH_SECURITY_ENABLED=true` | Merchant durable security/session controls       |
| `MERCHANT_AUTH_EMAIL_ENABLED=true`    | Merchant verification **and password reset**     |
| `MERCHANT_DASHBOARD_ORIGIN`           | Exact HTTPS dashboard origin, no trailing slash  |
| `CUSTOMER_AUTH_BRIDGE_SECRET`         | Independent backend/storefront secret            |
| `CUSTOMER_AUTH_SECURITY_ENABLED=true` | Customer durable security/session controls       |
| `CUSTOMER_AUTH_EMAIL_ENABLED=true`    | Customer verification and password reset         |
| `CUSTOMER_STOREFRONT_ORIGIN`          | Exact HTTPS storefront origin, no trailing slash |

Compose derives the two origins from `DASHBOARD_HOST` and `STOREFRONT_HOST` and forwards
these flags/secrets. Do not put account login passwords in these fields. Auth email
uses a confidential encrypted queue and the selected provider transport rather than
persisting reset/verification token bodies in ordinary notification records. Verification
is mailbox proof, not a new restriction on checkout. Reset links are single-use; old
customer bearer sessions are durably fenced. An uncertain reset needs a fresh link.
Keep the security flags on if delivery is temporarily paused.

### Lifecycle notices

Set `ORDER_EMAIL_STORE_NAME` and choose an actual rollout instant in strict UTC format
`YYYY-MM-DDTHH:mm:ss.sssZ` for `CUSTOMER_LIFECYCLE_EMAIL_START_AT`. Then enable
`CUSTOMER_LIFECYCLE_EMAIL_ENABLED=true`. Historical events before the cutoff are not
sent. Leave overlapping `ORDER_SHIPMENT_EMAIL_ENABLED` and
`ORDER_REFUND_EMAIL_ENABLED` off; simultaneous activation is rejected.

Covers sent/delivered, customer return request, merchant return decision/inspection,
and native refund records. No-notification orders are excluded. Native provider
acceptance is **not inbox delivery**, and recorded refunds do not guarantee settlement.
The minute job processes up to 20 events per run.

Each event has one durable send attempt. The state is written `unknown` **before**
calling the provider. It becomes `accepted` only after native provider success;
invalid recipient/payload becomes `review`. A lost response/crash can leave `unknown`
even if mail was sent. There is deliberately no automatic retry or history deletion.

Operator recovery: inspect the merchant order email activity and correlate its event,
time, recipient and native notification with Brevo logs. Do not delete/reset notice
rows or re-enable legacy notices to force resends. If delivery cannot be established,
contact the customer manually after checking provider records, recording that action
outside immutable send history. `review` needs recipient/data correction and manual
follow-up; correcting data does not automatically resend an already-claimed event.
A self-service retry/reconciliation UI is not implemented.

### Customer orders and return intake

Signed-in customers can open only orders whose native `customer_id` is their own;
matching email is insufficient. Detail shows native totals, shipment state, return
history and recorded native refunds (full/partial), plus pending supported partial
refund commands. No internal metadata or payment credentials are returned.

`CUSTOMER_RETURNS_ENABLED=true` is review-only intake, not refund/stock authority.
It also requires the installed/enabled merchant return workflow and its existing
isolated-staging guards. Only supported enrolled version-1 shipped orders/available
quantities are admitted; full-refund commands and conflicting physical requests block
intake. A line has one immutable customer request; changes require contacting the store.
Merchant decisions and physical receipt/refunds stay separate, guarded operations.

## Acceptance before enabling for a client

- Apply migrations/back up first; prove Redis, HTTPS origins and private cookies.
- Exercise actual merchant and customer verification/reset into real inboxes, expiry,
  replay rejection, wrong identity and old-session rejection after reset.
- Exercise owned order detail and merchant return handoff in connected storefront/UI;
  verify no stock/money effects at intake.
- Send each lifecycle event through Brevo; check dashboard activity and provider/inbox
  correlation, plus lost-response handling without duplicate retries.
- Payments remain staging-only until separately approved; email keys grant no payment
  activation or production eligibility.

Local evidence: full native schema suite, native customer auth/reset/session fencing,
regional customer return handoff, lifecycle persistence/dedup/uncertain-send guards,
real backend HTTP ownership/analytics/scheduled-offer routes; dashboard production
browser checks. Storefront production browser checks cover EN/AR recovery pages with
mail disabled, fragment removal, anonymous detail redirect and automated accessibility.
Actual email, Redis/HTTPS rollout and connected signed-in storefront browser acceptance
remain outstanding. The older cart-coupled customer browser script also needs its seeded
product fixture restored; its missing `bubbles-olive` product is not a passing result.
