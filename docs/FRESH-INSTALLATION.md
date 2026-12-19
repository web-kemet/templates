# Fresh installation: non-demo operator provisioning

This is a new **operator-only staging setup path**, not the completed merchant onboarding wizard and not production approval. It initializes a bare installation without sample products/accounts, fake shipping prices, tax rates or payment activation. Existing installations must use their reviewed upgrade procedure, **not** this tool.

## Preconditions

- A new, isolated deployment project with empty PostgreSQL volume, matching backend image, secure `deploy/.env`, real staging S3 configuration and planned HTTPS hostnames. See [deployment](DEPLOYMENT.md).
- Applications/merchant access remain stopped. This is offline setup, not a concurrently writable setup endpoint.
- Choose the actual store name and lowercase currency. A currency does not imply countries, taxes, payment eligibility or legal compliance.
- Build the matching backend image using `sh scripts/compose.sh build backend`.

## Install the schema and native relationship tables

Compose validates the storefront key even for infrastructure-only commands. Until provisioning gives you the real key, scope a **nonfunctional placeholder to these commands only**; never save it as a usable key or start frontends with it:

```sh
MEDUSA_PUBLISHABLE_KEY=provisioning-only sh scripts/compose.sh up -d postgres redis
MEDUSA_PUBLISHABLE_KEY=provisioning-only sh scripts/compose.sh --profile tools run --rm migrate-fresh
```

`migrate-fresh` runs the current native Medusa `db:migrate --skip-scripts --execute-safe-links --execute-safe-search`. Unlike the existing upgrade migration service, it does not skip native relationship-table creation. Only safe link/search changes are automatically allowed; it does not approve destructive link operations. It does not seed a catalog or apply staging-only money-operation guard installers.

## Provision store settings and the single shipping point

Replace the name/currency with your intended values:

```sh
MEDUSA_PUBLISHABLE_KEY=provisioning-only sh scripts/compose.sh --profile tools run --rm \
  -e PROVISION_CONFIRM=empty-installation \
  -e 'PROVISION_STORE_NAME=Client Store' \
  -e PROVISION_CURRENCY=usd \
  provision
```

The compiled operator command `src/scripts/provision-installation.js` uses native Medusa workflows. Medusa's application loader creates its own default store, channel and publishable key; provisioning accepts only that narrow baseline with no locations/products/orders/users/customers/regions. It reuses the default channel/key, creates one shipping point and its channel link, then sets the store name, currency and default location.

Copy the resulting **Store publishable key** from private operator output into `MEDUSA_PUBLISHABLE_KEY` in `deploy/.env`. It is not an admin token or payment key. Deployment output should still remain private. Do not leave the placeholder in configuration.

The tool refuses repeat provisioning and non-empty/partially provisioned stores. It holds an advisory transaction lock against other cooperating provisioning commands. **The entire multi-workflow operation is not one atomic transaction.** On failure after writes, stop and inspect; for a genuinely new disposable installation, restore its known-empty backup/recreate only its explicitly identified disposable database through your reviewed procedure. Never automatically delete volumes or rerun demo seeds. The lock does not fence arbitrary external writers; offline setup is mandatory.

## What remains before the client can use the store

- Securely provision/claim the single merchant account. A protected first-run claim UI is **not complete**. Do not use demo accounts, public registration as an admin shortcut, or a shared password stored in env. This path deliberately stops short of account creation.
- Complete market/country, tax review, shipping profile/provider/service-zone/rate configuration, branding and catalog through supported setup. This initial path does **not** make checkout ready or invent merchant decisions.
- Verify storage, Redis events/locks, scheduled workers and real HTTPS authentication on the target host.
- Connect Brevo and payment sandboxes through the reviewed deployment activation work; current Compose payment/order-email wiring restrictions remain.
- Start the matching apps/proxy only after their setup is ready, using the deployment guide.

## Evidence and limits

Checked in this development environment: compiled backend; actual native migrations plus safe link/search synchronization on an isolated PostgreSQL 17 database using the application configuration with external integrations disabled; successful provisioning; store defaults and one publishable key; no products/orders/users/customers/regions; repeat refusal without another key. Backend typecheck passed. Actual backend HTTP also passed native health, empty Store API catalog with the provisioned key, and anonymous admin rejection (401); this is not full-stack UI/deployed acceptance.

This check used no provider credentials and did not exercise S3 requests, Redis, Docker images, Caddy, real HTTP onboarding or provider delivery/settlement. Docker is not installed in the current workspace, so Compose runtime acceptance remains blocked. The private one-off verification and logs are under `.local/`, not shipped as a new acceptance framework.
