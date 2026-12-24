# Conventional checkout staging package

## What this slice delivers

A supported **fresh, offline, isolated-staging configuration path** for the existing
merchant-selected Stripe/iyzico/Moyasar test checkout and bounded order workflows.
It does not add another checkout, accept live payments, enable crypto, deploy the
VPS, or provide an in-place upgrade for existing checkout/order history. A separate explicit [payment-off preservation upgrade](CONVENTIONAL-CHECKOUT-UPGRADE.md) now supports unpaid carts/catalog/customer/configuration data only; never paid history or partial installations.

- `deploy/compose.checkout-staging.yaml`: optional CloudPanel-only overlay. Backend
  and explicit migration tools receive the same staging configuration. Storefront
  receives only the shared server-side bridge/mode/trusted-header settings, not
  vault keys or provider credentials. It adds no ports, volumes or proxy service.
- `deploy/checkout-staging.env.example`: **merge-only** optional settings. All new
  execution/email flags default off. Ordinary Compose entrypoints remain unchanged.
- `node scripts/compose-checkout-staging.mjs …`: bounded operator entrypoint using
  only `compose.cloudpanel.yaml` plus this overlay. It never includes the dedicated-
  host Caddy stack, accepts arbitrary Compose arguments, sources a shell env file,
  prints resolved configuration, seeds data or automatically installs dependencies.
- `install-conventional-checkout-staging`: one explicit atomic guard installer,
  reusing the existing native order/accounting/ownership, dispatch/delivery/review,
  conventional shipping, full/partial/regional refund and restock protections.
- `verify-conventional-checkout-staging`: read-only checks for the five installation
  markers and active ownership, partial-shipping/refund, delivery and restock guard
  groups. The wrapper runs it before `up`; failure prevents starting the apps.
  This is installation presence checking, not a complete schema-tamper/security audit.

The base regional refund contract remains one command per iyzico/Moyasar payment;
the existing optional sequential Moyasar upgrade is not silently installed by this
package. Stripe retains its supported sequential behavior.

The overlay is JSON syntax, which is valid YAML, and is checked against the exported
configuration map in `scripts/lib/checkout-staging.mjs`. Do not hand-edit one side
without updating the other and running the package tests.

## Configuration and safety contract

The operator wrapper requires Node 22 and a private owner-only `deploy/.env` file
(`chmod 600` on Linux). The file is parsed as literal data with Node's env parser;
no shell execution or environment interpolation is performed. Dollar expansion,
duplicate keys and files over 64 KiB are rejected to avoid ambiguous Compose/Node
interpretation. Existing valid literal files can be merged; never overwrite one.

Preflight requires:

- Explicit `MERCHANT_TEST_CHECKOUT_ENABLED=true` and
  `PAYMENT_CHECKOUT_STAGE=isolated-staging`.
- Three distinct valid hostnames and an explicit versioned `APP_IMAGE_TAG`, not
  `latest`/`staging`; stable `COMPOSE_PROJECT_NAME` for the installation's volumes.
- Independent valid JWT/cookie/checkout/abuse secrets and enabled shared auth limits;
  credential vault namespace/keyring with canonical independent 32-byte keys.
- Exactly **one** native merchant owner ID, with existing draft/probe setup enabled.
- `IYZICO_TRUSTED_IP_HEADER=x-real-ip` and explicit
  `CHECKOUT_STAGING_EDGE_REVIEWED=direct-https-loopback-only` acknowledgement.
  This acknowledgement is not proof: an operator must actually verify the edge.
- Consistent order/return/refund dependencies. Enabling customer return intake or
  restocking cannot substitute for enabling the merchant return workflow.
- No deployment-native provider keys, reference-checkout flags or crypto activation.
  Merchant **test** credentials continue to use the existing encrypted dashboard
  setup, verification and separately confirmed test-provider selection.
- Optional Brevo sends require sender/provider configuration, event monitoring and
  explicit valid UTC rollout cutoffs for order/lifecycle notices. Conventional paid
  receipts use the paired order/native flags. Legacy shipment/refund notice workers
  stay off so they do not duplicate unified lifecycle notices.

Provider credentials are not needed to validate/install guards. Do not acquire or
request accounts/keys before their actual sandbox acceptance checkpoint. A provider
probe is a read/eligibility signal, not proof of purchase/capture/refund/webhook safety.

The wrapper deliberately takes its application/Compose configuration from the
reviewed file, not ambient shell overrides. It forwards normal Docker connection
context variables so a deliberately selected Docker context still works; verify
that context points at the intended host before any state-changing command.
Never put secrets into CLI arguments, screenshots, logs or chat. `config` always
uses `--quiet`; do not replace it with a rendered-config dump.

## Operator sequence — future authorized rollout only

**None of these target-host actions were executed during this development slice.**
The existing VPS and its database remain untouched. Use the established
[CloudPanel procedure](CLOUDPANEL-STAGING.md) and [fresh-install contract](FRESH-INSTALLATION.md).
These are Linux/operator commands from the project root, not instructions to run
against the current staging database or to perform a host-wide installation.

1. At the approved rollout checkpoint, identify the exact project, Docker context,
   restorable snapshot, image tag and independent database/media/key backups.
   Preserve other websites/Node/PHP/Redis. Confirm disk/port capacity and no added
   hosting/storage spend. An independent fresh test installation must not reuse
   the current project's database or volume namespace.
2. Follow existing **payment-off** fresh-install image/database/migration/provisioning
   and offline merchant-creation steps using `scripts/compose-cloudpanel.sh`.
   This obtains the real installation publishable key and merchant ID without
   fake users or demo seeding. Keep public apps/writers stopped and edge access
   closed. The new wrapper is not a replacement bootstrap/provisioning framework.
3. Merge optional values from `deploy/checkout-staging.env.example` into the private
   file, editing existing keys instead of appending duplicates. Set the required
   test/mode/vault/owner/abuse/edge settings; leave all new operation and mail flags
   off initially. Back up the keyring independently and preserve historical entries.
4. Verify the actual direct-HTTPS CloudPanel topology: app ports bound only to
   loopback, no alternate public origin, overwritten `X-Real-IP` from the direct
   socket peer (not shopper input), cache disabled, cookies secure and existing
   access/request limits retained. Existing snippets already overwrite the header.
   A CDN/forwarding chain is **not** covered by this package acknowledgement.
5. Run local-file preflight (no Docker/network/process side effects):

   ```sh
   node scripts/compose-checkout-staging.mjs preflight
   ```

   Then require actual Compose v2 schema/merge validation on the intended host:

   ```sh
   node scripts/compose-checkout-staging.mjs config
   ```

   Neither command proves that tables, guards, TLS, providers or email work.

6. Build the exact versioned images if not already built, only under the reviewed
   change window:

   ```sh
   CHECKOUT_STAGING_ACTION_CONFIRM=reviewed-project-snapshot-and-edge \
     node scripts/compose-checkout-staging.mjs build
   ```

7. With database/Redis healthy and all application writers stopped, perform the
   explicit **fresh-only** guard installation:

   ```sh
   CHECKOUT_STAGING_ACTION_CONFIRM=reviewed-project-snapshot-and-edge \
     node scripts/compose-checkout-staging.mjs install-guards
   node scripts/compose-checkout-staging.mjs verify-guards
   ```

   The tool does not start dependencies. It refuses any cart/order/payment/capture/
   refund/checkout ownership/session/admission/install history, including soft-deleted
   rows in checked tables. Catalog, store settings and securely created merchant
   accounts may already exist. One transaction installs all guards and markers;
   failure rolls back the whole operation. A repeat is an error, not an upgrade.
   **Do not delete data, change the namespace, reset or reseed to make it pass.**

8. After verification, deliberately enable the bounded operation flags required
   for the agreed test journey in the same private file: order operations,
   manual/partial/conventional dispatch, delivery/review, full-refund/reconciliation,
   returns/restocking and partial-refund preview/execution. Customer intake uses
   the existing separate `CUSTOMER_RETURNS_ENABLED` flag. Rerun preflight/config.
   Leave mail flags off until sender/inbox/event rollout is ready.
9. Start only the application services under the reviewed change window:

   ```sh
   CHECKOUT_STAGING_ACTION_CONFIRM=reviewed-project-snapshot-and-edge \
     node scripts/compose-checkout-staging.mjs up
   ```

   The wrapper verifies database guards first and propagates any failing exit code.
   It uses prebuilt images with no implicit pull/build. Do not reopen edge access
   before application/native-auth/ownership/health checks succeed. There is no
   merchant credential selection or provider request in the installer itself.

10. Using the existing merchant payment setup, save/verify **test** credentials and
    separately confirm the intended test provider. Complete supported native region/
    provider assignment for the chosen market; the package does not silently alter
    market eligibility or auto-assign all gateways. Verify supported currency and
    original-account refund IP prerequisites, especially iyzico. Configure provider
    callbacks/webhooks only according to the actual supported contract. Moyasar
    webhook onboarding is still explicitly incomplete and must not be claimed done.
11. Execute the agreed connected browser/provider test matrix before accepting the
    installation: purchase/return/history, captures/refunds, merchant shipment entry,
    ownership, decline/abandon/pending/unknown outcomes, restock independence and
    restart/recovery. Optional paid receipts use explicit order/native cutoffs;
    unified lifecycle notices and [Brevo event monitoring](EMAIL-DELIVERY-MONITORING.md)
    require their own actual rollout/acceptance, without replaying historical events.

## Safe disable, outstanding transactions and rollback

This wrapper deliberately has no arbitrary `exec`, `down`, `down -v`, pruning,
volume deletion or reinstall command. Do not use an ordinary payment-off entrypoint
as a shortcut rollback after accepting test transactions.

To stop **new** checkouts, use the existing merchant disable-new-checkouts command
with password/MFA/revision confirmation. Keep the installation flags, original
credential versions, vault namespace/keyring, original origins and required services
available for pinned session completion/reconciliation. Selection disable must not
be confused with deleting credentials or disabling all callbacks/workers.

Operation-specific flags can stop new commands within their documented contracts;
keep explicit original-command recovery available. The full-refund reconciliation
job currently requires the refund-execution flag too: disabling that flag also
stops its scheduled inspection. Plan operator recovery before pausing it; do not
promise that flag changes automatically drain every outstanding command. Partial
refunds retain their existing bounded/manual recovery contract.

For a rollout incident, restrict edge entry and pause the affected new actions,
inspect original command evidence, and use the existing
[recovery runbook](CHECKOUT-RECOVERY-RUNBOOK.md). Do not blindly refund/retry or restore
a pre-payment database snapshot after external side effects. Retain reconciliation
access to the original account. A code rollback must match the installed guard/
schema definitions; the fresh installer is never a downgrade/reinstall mechanism.
Use only the separate [payment-off preservation path](CONVENTIONAL-CHECKOUT-UPGRADE.md) for an eligible offline baseline. Order/payment-history upgrades still need separate inspection and are not supported here.

## Local verification and remaining boundaries

- Backend production build succeeds.
- Package tests check strict configuration, key/flag/cutoff rejection, overlay/map
  parity, secret isolation, unchanged base defaults, actual backend/storefront
  configuration boundaries, private-file permissions, CLI allowlist, quiet config,
  shell-override isolation, original exit codes and startup refusal on guard failure.
- The existing disposable **native Medusa 2.23.2/PostgreSQL migration harness** has
  an opt-in `CHECKOUT_PACKAGE_INSTALL_ONLY=true` path. It exercises the actual
  composed installer against a real fully migrated schema: late failure rollback,
  concurrent/repeat refusal, installed markers, missing-trigger verification and
  zero business/payment/account-selection/notification rows or provider calls.
- The original full native schema/workflow regression was also rerun successfully
  in its normal mode. Its existing external-provider transport remains synthetic;
  this is separate from acceptance of a purchased order through the new package.
- Repeatable package command: `pnpm test:checkout-package` (build + six package
  checks + isolated native installation checks).
- Focused commands:

  ```sh
  pnpm --filter @bubbles/backend build
  node --test tests/checkout-staging-package.test.mjs
  CHECKOUT_PACKAGE_INSTALL_ONLY=true node scripts/test-checkout-native-schema.mjs
  node scripts/test-checkout-native-schema.mjs
  ```

**Not verified here:** Docker Compose's actual resolver/build/runtime, a real
CloudPanel edge, Redis container recovery, browser-entered purchase through these
images, provider HTTP/webhooks, mailboxes or an actual target upgrade. The separate payment-off/unpaid-cart preservation upgrade is locally tested, not accepted on target. Docker
is unavailable in this workspace, so mocked command tests and object/YAML parity
are not presented as actual Compose acceptance. No VPS access, public deployment,
source release-gate change, crypto/live activation or added spend occurred.

## Follow-up local additions

- [Moyasar test-webhook onboarding](MOYASAR-WEBHOOK-ONBOARDING.md): encrypted challenge intake and protected manual-dashboard code reveal, independently enabled with `MOYASAR_WEBHOOK_ONBOARDING_ENABLED=false` by default. This does not enable the payment inbox or prove provider verification.
- [Bounded preservation upgrade and proposed rollout plan](CONVENTIONAL-CHECKOUT-UPGRADE.md): `assess-upgrade` (read-only DB assessment) and explicit `upgrade-guards` (offline payment-off/unpaid-cart baseline only). New commands do not authorize target changes. `install-guards` remains fresh-only.
- Repeatable checks: `pnpm test:checkout-upgrade` and `pnpm test:moyasar-onboarding`. Dashboard production build passes; Chromium UI checks use a synthetic server action, not connected session/provider acceptance.
