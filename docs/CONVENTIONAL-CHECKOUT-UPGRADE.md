# Preservation-safe conventional staging upgrade

## Supported boundary

The default installer remains **fresh-only**. A separate explicit offline path now supports an existing fully migrated Medusa 2.23.2 installation with customer/catalog/configuration data and **unpaid carts only**, and no conventional guard installation or order/payment/admission/provider-ledger history. It installs the existing guards atomically without reseeding, deleting or rewriting business rows.

This is not an arbitrary historical-schema upgrade, paid-order migration, downgrade or reinstall. Partial installations, existing checkout/payment/order history, prior guard functions or unknown schemas must stop for review. Do not delete history or reset/reseed a database to fit the supported path. An already installed package can be assessed/verified but is never reinstalled by this command.

- Read-only script: `assess-conventional-checkout-upgrade.ts` reports structural state without customer/payment details. `eligible_payment_off` is **not** proof that the running target is offline or a backup is restorable. `installed` checks existing marker/trigger presence, not full function provenance.
- Installer: `upgrade-conventional-checkout-staging.ts`, using `installConventionalStaging(db, "payment-off-upgrade")`. Isolated merchant-test staging and explicit offline/restorable-backup confirmation required; crypto refused. It holds transaction/advisory locks and checks eligibility again under lock. PostgreSQL DDL and markers roll back together on failure.
- Preserves unpaid carts, addresses, catalog, customers, store settings, stock values and custom text. It creates guards/markers, not a selected provider/account, purchase, notification, stock movement or remote request.
- The scripts cannot prove all outside writers are stopped. Offline operation and backups remain operator prerequisites, never inferred from an environment acknowledgment.

## Planned authorized rollout — not authorization to run it now

**Current boundary:** no redeployment and no staging data changes. Do not run these steps on the VPS until outstanding local corrections and this plan are accepted and the rollout is explicitly authorized. Additional staging spend remains $0.

### Local/release checks first

1. Match release source, Node 22/pnpm lockfile, reviewed images and configuration. Keep live/crypto/source release gates closed.
2. Run the actual Docker Compose resolver/build/runtime in a Docker-capable environment before target changes. The current sandbox has no Docker engine or Compose executable; object/CLI tests do not substitute for it.
3. Use the CloudPanel-only topology and private merged environment file. Do not replace global Nginx, disturb unrelated Node/PHP/Redis services, upgrade/reboot the host broadly or expose container DB/Redis/app ports publicly.
4. Verify current target schema/guard baseline and source version; never infer eligibility from an old staging description. A migrated **disposable restored copy** is preferred for the first assessment/rehearsal.

### Authorized target window

1. Produce a restorable project-scoped database/media/configuration snapshot and verify its restore on a disposable copy. Preserve unrelated sites. An untested backup file is not a passed restore gate; off-host backup remains unverified and the rejected paid/card-based route is not reintroduced.
2. Restrict checkout writes at the edge and stop this project's app/workers and other project DB writers using reviewed project-specific commands. Do not stop shared services or other sites. Inventory any remote in-flight operations before deciding a backup can safely be restored.
3. Run reviewed native schema migrations offline without seeds. Keep the vault installation/keyring/original account credentials and media intact. Review migration compatibility first; do not use fresh provisioning on an existing installation.
4. From the **VPS Linux project directory**, not Mac Terminal, run:

   ```sh
   node scripts/compose-checkout-staging.mjs preflight
   node scripts/compose-checkout-staging.mjs config
   node scripts/compose-checkout-staging.mjs assess-upgrade
   ```

   Assessment is read-only at the database level but starts a tooling container. Stop on `blocked`, errors, schema mismatch or an unexpected state. For `installed`, use `verify-guards` and matching release review instead of reinstalling. For eligible payment-off only, continue after reviewing the disposable restore/rehearsal result.

5. Run the bounded upgrade explicitly:

   ```sh
   CHECKOUT_STAGING_ACTION_CONFIRM=reviewed-project-snapshot-and-edge \
   CHECKOUT_STAGING_UPGRADE_CONFIRM=offline-restorable-backup-preserve-unpaid-carts-native-2.23.2 \
   node scripts/compose-checkout-staging.mjs upgrade-guards
   node scripts/compose-checkout-staging.mjs verify-guards
   ```

   The wrapper never builds/pulls implicitly or starts app dependencies for this action. It preserves command failure status. A failed transaction is not permission to reset data or rerun against a different baseline.

6. Compare pre/post merchant/customer/catalog/cart/settings/stock/custom-text counts and representative records privately, without dumping personal data into chat/logs. Restart only reviewed project services through the guarded `up` path. Verify HTTPS, trusted edge, media and worker health before admitting test actions.
7. Use merchant-owned **sandbox** credentials privately only immediately before the connected test. Complete [Moyasar onboarding](MOYASAR-WEBHOOK-ONBOARDING.md), provider purchase/3DS/decline/cancel/capture/refund/callback/replay checks and real Brevo inbox/event/suppression acceptance. No live transactions.
8. Execute connected merchant/customer lifecycle, CSV **template** download (the original deployed fault is still unroot-caused), imports/exports, tax/media/content/policy/branding/preview checks and price/discount/tax/shipping/refund reconciliation. Keep the ten-product staging limit.
9. Exercise worker/Redis restart, interrupted-command recovery, restore-without-replay, security/privacy and capacity checks. A target run is incomplete without recorded outcomes and rollback boundaries.

### Rollback

Before external payment/email effects, failed guard installation rolls back atomically. Schema/code rollback still needs the matching reviewed migration plan. After any remote money/email action, do **not** blindly restore a pre-action database snapshot or replay commands. Restrict new actions, retain original account/session evidence and follow [CHECKOUT-RECOVERY-RUNBOOK.md](CHECKOUT-RECOVERY-RUNBOOK.md). Upgrade commands are not downgrades.

## Restored-copy local rehearsal

The separate [local cold restore rehearsal](LOCAL-RESTORE-REHEARSAL.md) now passes: actual disposable PostgreSQL/media/private-keyring backup, corruption refusal, source-loss simulation, independent restored cluster, migration rerun, exact business/stock/draft preservation, upgrade and cold restart. Run `pnpm test:restore-local`. This is same-binary local physical restoration with payment-off fixtures, not off-host/Docker/target recovery or in-flight worker replay acceptance. The target rollout/snapshot gate above remains unchanged.

## Local evidence

`pnpm test:checkout-upgrade` builds the backend and runs actual migration/upgrade checks in a disposable native Medusa 2.23.2/PostgreSQL database. Tests preserve exact native customer/cart/address/product/store/stock snapshots, reject the default fresh installer on existing carts, block payment collection history, require explicit confirmation, roll back a deliberately late guard failure, install once, verify, and refuse reinstall without mutations or provider calls. The package suite additionally checks upgrade CLI confirmations/allowlist/exit status.

Actual Docker/Compose resolver, image builds/runtime, target schema assessment/restore/rollout, live connected authentication, provider/inbox/browser-paid acceptance and paid-history upgrades remain **unverified/unsupported**, not implied by these local tests.
