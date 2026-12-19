# Fresh installation: non-demo operator provisioning

This is a new **operator-only staging setup path**, not production approval. It initializes a bare installation without sample products/accounts, fake shipping prices, tax rates or payment activation. Existing installations must use their reviewed upgrade procedure, **not** this tool.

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

## Create the single merchant account (protected offline path)

This is operator-assisted native account creation, **not a public signup/claim endpoint**.
No invitation/staff hierarchy or new authentication provider is added. Keep public apps
and other writers stopped. Run this after provisioning, before creating customers.

Create a private temporary file **outside the repository** on the deployment host. The
following prompts avoid putting the password in shell history, argv or environment values:

```sh
python3 - <<'PYTHON'
import getpass, json, os, tempfile
email = input("Merchant email: ").strip()
password = getpass.getpass("New merchant password (16–128 characters): ")
if password != getpass.getpass("Confirm password: "):
    raise SystemExit("Passwords differ; no file written")
fd, path = tempfile.mkstemp(prefix="first-merchant-", suffix=".json")
with os.fdopen(fd, "w") as f:
    json.dump({"email": email, "password": password}, f)
print("Private credential file:", path)
PYTHON
```

The backend image runs as `node` (UID/GID 1000 in the current image). The mounted
file must be readable by that UID while retaining mode 0600. If your host account has
a different UID, use the deployment host's privileged secret-file provisioning procedure
(e.g. `sudo chown 1000:1000 /absolute/private/first-merchant-file.json`) on this file only.
Do not make it world-readable or change ownership of application/data directories.
For a customized image, verify its runtime UID first. Direct host execution instead
requires the private file to be readable by that host process.

Use the printed absolute path in the read-only bind mount below. This path is not a
password. Do not put file contents into env, logs or chat. Password-manager generation
and secure direct handover to the merchant are recommended.

```sh
sh scripts/compose.sh --profile tools run --rm \
  -v /absolute/private/first-merchant-file.json:/run/first-merchant.json:ro \
  -e FIRST_MERCHANT_CONFIRM=offline-first-account \
  -e FIRST_MERCHANT_CREDENTIAL_FILE=/run/first-merchant.json \
  create-first-merchant
```

The command requires a private regular file (no group/world permissions, no symlink,
maximum 4 KiB), provisioned defaults and exactly one shipping location. Any existing
user, auth identity or invitation—including soft-deleted records—closes this first-run
path. Cooperating account/provision commands share an advisory lock. The native user
workflow and emailpass auth provider create the identity and bind `user_id`; no bearer
or session token is output. No email or payment feature is enabled.

**Not atomic across native workflows:** failure can leave a user or identity. This
intentionally blocks another first-run attempt. Stop, inspect native records and use
reviewed recovery; never delete accounts to reopen setup or rerun blindly. The command
does not fence arbitrary external writers; stopping apps/writers is mandatory. An
operator with database/CLI access remains privileged; this is not an OS security boundary.

After success, delete the temporary credential file through the host's secret-file
handling procedure (ordinary deletion does not promise secure erasure on SSD/backups).
Start the reviewed stack and sign in at the normal dashboard `/en/login`, `/ar/login`
or `/tr/login`. Open **Installation setup** on the overview page (`/{locale}/setup`).
It links directly to existing native-backed branding, market/currency/tax, shipping and
product controls, with freshly derived configured/needs-setup/unavailable states. A
configuration-found state is a review cue—not proof that tax, stock, shipping coverage
or checkout is correct. The checklist has no fake "launch complete" button.

## What remains before the client can use the store

- Use the protected offline account creation above and the authenticated setup page. A remote self-service token-claim UI is not implemented; no public admin-registration shortcut is provided. Validate the connected HTTPS login/setup journey on the target host.
- Complete market/country, tax review, shipping profile/provider/service-zone/rate configuration, branding and catalog through supported setup. This initial path does **not** make checkout ready or invent merchant decisions.
- Verify storage, Redis events/locks, scheduled workers and real HTTPS authentication on the target host.
- Connect Brevo and payment sandboxes through the reviewed deployment activation work; current Compose payment/order-email wiring restrictions remain.
- Start the matching apps/proxy only after their setup is ready, using the deployment guide.

## Evidence and limits

Checked in this development environment: compiled backend; actual native migrations plus safe link/search synchronization on an isolated PostgreSQL 17 database using the application configuration with external integrations disabled; successful provisioning; store defaults and one publishable key; no products/orders/users/customers/regions; repeat refusal without another key. Backend typecheck passed. Actual backend HTTP also passed native health, empty Store API catalog with the provisioned key, and anonymous admin rejection (401); this is not full-stack UI/deployed acceptance.

This check used no provider credentials and did not exercise S3 requests, Redis, Docker images, Caddy, real HTTP onboarding or provider delivery/settlement. Docker is not installed in the current workspace, so Compose runtime acceptance remains blocked. The private one-off verification and logs are under `.local/`, not shipped as a new acceptance framework.

## Latest onboarding verification (2026-12-09)

Actual isolated PostgreSQL/Medusa migrations and empty provisioning → private-file first
merchant creation → repeat refusal → real HTTP emailpass login passed. The merchant-only
setup endpoint returned native states; customer access was rejected. Native owned-order,
analytics and scheduled-offer HTTP regressions also passed. A discovered all-history
analytics regression (undefined optional filters) was fixed and regression-tested.
These checks used no S3/Redis/Docker/provider/HTTPS integration; those gates remain open.
