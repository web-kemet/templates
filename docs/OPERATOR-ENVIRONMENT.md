# Developer/operator environment setup

The root [`.env.example`](../.env.example) answers **what you, as the software developer/operator, must provision**. It is a template, not live credentials or a claim of production readiness. One independent installation/database/storage/secret set per merchant remains the deployment model.

## Which file to use

| Execution path                            | Private configuration file   | Example                                                |
| ----------------------------------------- | ---------------------------- | ------------------------------------------------------ |
| Full-stack HTTPS Compose candidate        | `deploy/.env`                | `deploy/.env.example` (authoritative Compose template) |
| CloudPanel/shared Nginx Compose candidate | `deploy/.env`                | Same example; optional `CLOUDPANEL_*_PORT` settings    |
| Backend running directly on the host      | `apps/backend/.env`          | `apps/backend/.env.example`                            |
| Dashboard running directly on the host    | `apps/dashboard/.env.local`  | `apps/dashboard/.env.example`                          |
| Storefront running directly on the host   | `apps/storefront/.env.local` | `apps/storefront/.env.example`                         |

From a new checkout, if `deploy/.env` does not already exist:

```sh
cp deploy/.env.example deploy/.env
chmod 600 deploy/.env
```

Do not overwrite an existing installation file. `scripts/compose.sh` explicitly reads `deploy/.env`. Copying the example to root `.env` does **not** configure all three applications; the root Compose file is database-only. App examples are alternatives for host-run processes, not files you must populate as well for Compose. Runtime Compose environment supplies the app settings in containers.

Use `scripts/compose-cloudpanel.sh` for the [CloudPanel topology](CLOUDPANEL-STAGING.md);
it reads the same private file, without starting Caddy. Do not combine the two entrypoints.

The template's active keys are referenced by `deploy/compose.yaml` or the optional
`deploy/compose.cloudpanel.yaml` topology. Backend-native provider example names remain comments, not functioning default Compose inputs. The optional conventional checkout package has its own validated overlay/settings; see [CONVENTIONAL-CHECKOUT-STAGING-PACKAGE.md](CONVENTIONAL-CHECKOUT-STAGING-PACKAGE.md). No real secret files were read or generated to produce this template.

## What you need as the developer/operator

1. **Hosting and DNS:** deployment host, three distinct HTTPS hostnames, TLS contact and an independent client project identity.
2. **Database/cache:** PostgreSQL and Redis credentials. Compose assembles internal connection URLs; host-run examples need their own reachable `DATABASE_URL`/`REDIS_URL`.
3. **Application secrets:** independently generated JWT/cookie secrets and an independent backend/dashboard email bridge secret. Generate each separately with `openssl rand -hex 32`.
4. **Durable media:** For persistent local staging see [LOCAL-MEDIA-STAGING.md](LOCAL-MEDIA-STAGING.md); otherwise use an S3-compatible bucket, region, access/secret key, public HTTPS file URL and optional compatible endpoint. Use appropriately scoped credentials; backup/recovery remains your responsibility.
5. **Store API access:** the target Medusa installation's publishable Store API key, obtained through provisioning—not an admin token, provider public key or a value copied from a fixture. Provision the single merchant login separately.
6. **Transactional email:** a Brevo account/API key and verified sender/domain; configure the provider-requested DNS records. Optional SendGrid is an alternative, not another mandatory account. This path uses the provider API, not SMTP username/password. The configured account may be operator-managed; keep installations/provider permissions isolated appropriately.
7. **Merchant credential encryption:** independent installation namespace, active key identifier, a securely backed-up keyring and the authorized single merchant's native user ID. Generate each master key with `openssl rand -base64 32`. `PAYMENT_CREDENTIAL_KEYS` is a JSON map whose key identifier matches `PAYMENT_CREDENTIAL_ACTIVE_KEY_ID`; preserve old entries until safe retirement. Master keys belong outside the database and Git.

Not every optional section is needed just to start inspecting the application. Empty secrets are intentionally unusable; do not replace them with sample strings reused across clients. Hostnames and sender examples must be replaced with yours. Never paste secrets, filled env files, rendered Compose configuration or private backups into chat.

## Mandatory production-runtime security admission

The backend runtime loader now refuses `NODE_ENV=production` startup unless all
three controls are explicitly `true`: `AUTH_RATE_LIMIT_ENABLED`,
`MERCHANT_AUTH_SECURITY_ENABLED`, and `CUSTOMER_AUTH_SECURITY_ENABLED`.
This applies to staging containers too: they run the production binary. Compilation
still works with non-secret placeholders because application runtime loaders are
not build hooks. Development/test execution is not production admission.

The example file's false security flags are **offline setup defaults, not a
runnable public configuration**. Complete the reviewed offline migration/setup
sequence, then enable these protections before starting the applications. Keep
all three enabled when pausing email; never disable session fencing to compensate
for an unavailable sender. Native invitations/user mutation and alternate customer
registration endpoints are closed regardless of rollout flags.

Supply independent generated JWT, cookie, auth-limit and both auth-bridge secrets.
The auth-limit key must be 64 hexadecimal characters. Canonical HTTPS dashboard
and storefront origins, authenticated PostgreSQL and Redis URLs are required.
Compose derives URLs/origins from its existing host/password fields; host-run
processes must supply them directly. Placeholder/example origins, reused application
secrets and obvious compile-placeholder secrets are refused. This is validation,
not an entropy certificate or a secret-generation/recovery service. The loader's
error names only configuration keys, never their values.

No email/payment provider key is required by this baseline gate; email delivery
may remain false until its separate setup is accepted. Passing it does **not**
activate checkout, certify fiscal compliance, prove edge/TLS/storage availability
or approve production deployment. Preserve existing private configuration and
backups; do not overwrite a deployed `.env` with this source template.

## Developer-owned services versus merchant-owned services

| Item                                                                 | Normal ownership                                               | Where it is configured                                                                 |
| -------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Hosting, database, cache, object storage, encryption and bridge keys | You/operator                                                   | Deployment secrets/env                                                                 |
| Platform verification/recovery sender and Brevo API key              | You/operator, or an isolated client-managed service account    | Backend deployment configuration; bridge/origin also reach dashboard                   |
| Merchant login/password                                              | Merchant; provisioned securely by operator                     | Authentication system, **not** a shared env login                                      |
| Stripe, iyzico, Moyasar, NOWPayments payment account credentials     | Each merchant's own account                                    | Supported encrypted merchant credential setup; original account pinned to transactions |
| Your developer payment sandbox credentials                           | You, for integration work only                                 | Supported sandbox setup; native reference-path examples are backend-only               |
| Apple Pay or other gateway-supported wallets                         | Gateway/merchant eligibility plus required domain verification | Respective provider/account setup; no universal Apple Pay API key in this app          |

A software developer account is not a substitute merchant payment account. Do not collect client payments into a shared developer gateway account. Merchant gateway enable/disable controls still need the underlying installation wiring, supported mode, verified credentials and provider eligibility. Secrets never belong in frontend public environment variables.

## What is actually wired today

- **Compose inputs work for:** hostnames/TLS, PostgreSQL/Redis, application secrets, S3-compatible media, Store API key, auth verification/recovery email configuration and draft merchant-credential vault/probe settings.
- **Auth email is configurable, not automatically activated:** migrations/security rollout, Redis, trusted HTTPS dashboard origin, matching bridge secret, provider sender/DNS and actual inbox acceptance are required. Only then enable the auth security/email flags. Keep the security rollout flag on if delivery is subsequently paused.
- **Order email is not wired for activation in this Compose recipe:** receipt, shipment and full-refund/cancellation email flags are explicitly false in `deploy/compose.yaml`. Adding `ORDER_EMAIL_ENABLED=true` to `deploy/.env` alone has no effect. Unified customer lifecycle notices have their own configurable wiring, and Brevo event monitoring/suppression now exists locally. The optional checkout overlay separately wires paired native paid-order receipt settings, disabled by default; actual inbox/event/worker acceptance remains.
- **Payments and new order-operation activation are not turnkey in this recipe:** current merchant checkout, return/refund guard installation and provider paths are isolated-staging-only. The default recipe does not forward their activation settings. The new optional CloudPanel conventional-checkout overlay forwards matching backend/storefront settings and supplies an atomic fresh-only installer plus read-only guard verifier. Its validated wrapper checks installation before application startup; a separate explicit payment-off/unpaid-cart preservation upgrade is now locally tested, while paid/order-history upgrades are unsupported and actual Docker/target/edge/provider acceptance remains open. See [upgrade plan](CONVENTIONAL-CHECKOUT-UPGRADE.md) and [Moyasar onboarding](MOYASAR-WEBHOOK-ONBOARDING.md). Extra env lines cannot override literal Compose values or closed source/runtime gates. See [regional partial refunds](REGIONAL-PARTIAL-REFUNDS.md), [payment execution](PARTIAL-REFUND-EXECUTION.md) and the per-app examples for current technical scope.
- **No fake integrations:** variables historically listed in the backend example for other integrations do not establish completed support. Do not acquire extra Tabby/Tamara/PayTR accounts merely because a placeholder name exists. Fiscal/ZATCA compliance is not activated by an environment value.

These gaps are product/deployment work to finish—not tasks for you to solve by guessing missing keys or running a growing set of internal fixture scripts. Real provider integration verification belongs on the connected staging product. Live activation needs reviewed implementation and release acceptance, not a bulk switch of test keys to live keys.

## Configuration acceptance

Before test deployment: validate the final Compose mapping privately, verify DNS/TLS, provision without demo seeding, apply the documented migrations, check durable media, then exercise real owner/customer sessions and actual Brevo inbox delivery. Confirm backups include the database/media and separately protected historical keyring. Do not expose admin tokens or API secrets in screenshots/logs.

This documentation/template update does not deploy services, create accounts, activate providers, change feature gates or prove Docker runtime acceptance. See [Deployment](DEPLOYMENT.md) and [current delivery checklist](CURRENT-CHECKLIST.md) for the existing deployment procedure and open release gates.

## Saudi merchant onboarding controls

The merchant now manages Saudi simulation device preparation, one-time enrollment,
saved status and retirement at **Settings → Saudi e-invoicing setup**, also linked
from Saudi country-tax guidance. Operator wiring and boundaries are in
[SAUDI-MERCHANT-ONBOARDING.md](SAUDI-MERCHANT-ONBOARDING.md). Both
`SAUDI_FISCAL_SETTINGS_ENABLED` and `SAUDI_FISCAL_SIMULATION_ENROLLMENT_ENABLED`
are false by default. Enabling simulation enrollment does not authorize legal
invoice issuance or production authority access.
