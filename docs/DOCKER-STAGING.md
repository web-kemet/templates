# Docker Compose staging — implementation checkpoint, runtime acceptance pending

> Current delivery gates: [Current checklist](CURRENT-CHECKLIST.md). Run [consolidated local acceptance](CONSOLIDATED-ACCEPTANCE.md) before target deployment; it does not replace deployed acceptance.

> For the current combined local/production instructions, start at
> [Deployment](DEPLOYMENT.md). This document retains the detailed staging packaging
> procedure; it is not production certification. The standalone M4 ZIP is not the
> current repository M5 deployment artifact.

> **Shared CloudPanel host:** do not run this direct-Caddy entrypoint. Use the separate
> [CloudPanel staging candidate](CLOUDPANEL-STAGING.md) and `scripts/compose-cloudpanel.sh`.
> No host changes are authorized until backup/rollback and installation approval.

## What this is

A single-merchant **staging packaging candidate**, not production certification or
a complete fresh-install wizard. It adds images for the storefront/dashboard/backend,
PostgreSQL, authenticated Redis and Caddy HTTPS ingress. One backend runs Medusa in
`shared` mode (HTTP server and background processing in the same process) to avoid
a second backend process on the initial small VPS. A dedicated worker can be split
later after concurrency/deployment verification. Do not scale backend replicas yet.

No blockchain node, BTCPay, Lightning operator or wallet infrastructure is included.
Crypto processing remains external NOWPayments. An unregistered development adapter
and gated checkout/completion code exist, but both source release gates remain closed
and runtime/provider acceptance is pending. Migration state is installation-specific, not a fixed pending count.
All external payment credentials are omitted. NOWPayments inbox/reconciliation/recovery/
coordination and storefront activation, plus Moyasar inbox activation, are forced off
in this stack. No legal invoice or production-payment claim is implied.

The old root `compose.yaml` still provides the optional local PostgreSQL-only setup.
The new full stack is **`deploy/compose.yaml`**. Always use the wrapper below so you
do not accidentally run the wrong Compose project. Existing WSL development remains
available; do not run Docker PostgreSQL against `.local/postgres`.

## Prerequisites — needed at staging rollout, not to continue writing code

- Docker Engine + Compose v2 on Linux, or Docker Desktop/WSL2 with Linux containers.
  Docker was not available in the development sandbox: images/config/runtime have
  not been validated with Docker yet.
- Three distinct DNS hostnames for storefront, dashboard, backend; DNS points at the
  deployment host. Ports 80/443 reachable for Caddy HTTPS issuance; no competing
  service already binding these ports. This profile is direct-to-Caddy, not a tested
  configuration behind another TLS proxy/CDN. Keep staging access restricted using
  a suitable firewall/VPN while preserving certificate validation access as needed.
- Separate staging database copy and staging S3-compatible bucket/public HTTPS media
  URL with restricted credentials. Do not point staging writes at production storage.
  Existing local-upload URLs/media must be migrated or made available deliberately;
  copying code does not transfer runtime uploaded media.
- For an existing merchant clone, its Store API publishable key linked to the correct
  channel, merchant credentials and catalog/channel/region configuration. The stack
  does not auto-seed, reset accounts or invent merchant data.
- An installation-specific Compose project name, secrets and image tag. Keep the
  project name stable: changing it selects different volumes and can look like data
  loss. Each merchant gets a separate project/database/media/credentials.

Target specs supplied: 2 CPU, 8GB RAM, 100GB disk, 8TB bandwidth. Limits in Compose
are initial budgets, not measured capacity guarantees. Build images on CI/a build
machine when possible; build sequentially on a small staging host. Retained pnpm
workspace dependencies make these first images larger; image slimming/digest pinning,
vulnerability scanning, disk planning and load verification remain deployment gates.
Use external media storage and off-host backups; leave room for image layers/logs.

## 1. Configuration

From the repository/application root:

```sh
cp deploy/.env.example deploy/.env
chmod 600 deploy/.env
```

Edit `deploy/.env` locally. Do not paste it in chat or commit it. Generate each
password/JWT/cookie secret independently with `openssl rand -hex 32`. Hex avoids
URL-escaping problems in internally constructed database/Redis URLs. Keep database
user/database names at their safe documented defaults unless you validate URL rules.
Set real hostnames, certificate contact and staging S3 configuration. No secrets are
Docker build arguments or required to be embedded in images. Next's baked `/media`
rewrite points to `http://backend:9000`; browser-facing requests remain relative.

`MEDUSA_PUBLISHABLE_KEY` is an installation Store API key, not an admin token. For an existing configured merchant clone, obtain its key securely. For a brand-new
installation use [fresh installation provisioning](FRESH-INSTALLATION.md), which
reuses native defaults and adds a single shipping point without demo seeding.
Merchant account claiming/onboarding is still unfinished; this is operator provisioning,
not a completed client first-run wizard.

Docker environment variables are visible to administrators with Docker access;
protect the env file/backups/host. Docker socket access is root-equivalent. A managed
secret store/file-secret adaptation and final hardening are later deployment work.
Do not share `docker compose config` output: interpolation can reveal secrets.

## 2. Build and validate configuration

```sh
sh scripts/compose.sh config --quiet
sh scripts/compose.sh build backend
sh scripts/compose.sh build storefront
sh scripts/compose.sh build dashboard
```

The wrapper selects the right compose/env files regardless of the caller's working
directory. Build-time backend config uses fixed non-secret compile placeholders,
not real keys or live URLs. Actual configuration is injected at runtime. Builds are
not migrations or seed operations. Do not use real production secrets during build.

For off-host builds, transfer/tag all three images consistently (or use an approved
private registry). Registry naming/push automation is not part of this checkpoint.

## 3. Start infrastructure, restore a staging copy, migrate deliberately

```sh
sh scripts/compose.sh up -d postgres redis
sh scripts/compose.sh ps
```

Before importing or migrating, identify the target project/volume and take verified
backups of any existing target data. Restore a deliberately selected staging dump
with your database-management procedure; no automated restore runs in this stack.
Do not copy a live PostgreSQL data directory into a new major-version container.
Rotate exposed development credentials; JWT secret changes invalidate old JWTs but
are not a substitute for managing account passwords/provider secrets.

Then apply schema migrations as an explicit one-shot step:

```sh
sh scripts/compose.sh --profile tools run --rm migrate
```

The migrate tool uses the built backend and `db:migrate --skip-scripts --skip-links
--skip-search`. It applies registered module migrations, including the new payment
ledger tables. It does NOT run demo scripts, reconcile links, provision accounts,
reset catalog data or replace content. New module links, if introduced in future,
need a separately reviewed link-sync step. Restore/upgrade links intentionally for
fresh provisioning; skipping link sync is not a complete clean-install procedure.
Back up before migrations; do not casually execute down migrations on financial data.

## 4. Start apps in the background

Only after migration success:

```sh
sh scripts/compose.sh up -d backend storefront dashboard proxy
sh scripts/compose.sh ps
sh scripts/compose.sh logs --tail=100 backend
```

Visit the configured storefront/dashboard **HTTPS** hostnames directly. The dashboard
uses normal Secure/HttpOnly/SameSite=Lax cookies, not embedded-preview CHIPS. Caddy
overwrites forwarded host/proto headers and app/database/Redis ports are not published
on the host. This is a staging route to verify auth, **not evidence the Arena cookie
incident was resolved**. Caddy certificate data and DB/Redis state use named volumes.

Health checks cover Redis/PostgreSQL reachability, backend native `/health`, and
Next process liveness at `/api/health`. Frontend liveness does not verify backend,
merchant key validity, media, login, migrations, payment state or order readiness.
Compose startup ordering is not ongoing dependency recovery. Docker restart policies
restart exited processes, not merely an unhealthy but running process; monitor alerts
and investigate unhealthy services.

The production media guard still requires S3; no local-upload bypass was added.
When REDIS_URL is supplied, backend config selects Redis cache/events/shared locking.
Their installed Medusa exports/options were inspected; runtime coordination is still
unverified. Custom in-memory Blog CMS locks and uncoordinated native/internal/background writes
are not made transaction-safe by enabling the shared Medusa locking provider. The
source-gated Store/admin cart admission guards are not universal database fencing. See blog/security
deployment gates. No real email provider is configured; transactional delivery remains
unfinished rather than silently using a development sink in production mode.

## 5. Everyday operation — no multiple terminals

```sh
sh scripts/compose.sh logs -f --tail=100  # Ctrl+C stops log following, not services
sh scripts/compose.sh stop              # stop services; retain containers/volumes
sh scripts/compose.sh up -d             # start again after provisioning/migrations
sh scripts/compose.sh restart dashboard
```

Never use `down -v`, `volume prune` or `system prune --volumes` on merchant deployments.
A local volume is not a backup. Back up PostgreSQL, S3 objects and relevant deployment
configuration/secrets/certificate state to secured off-host storage; demonstrate restore
into an isolated environment. Redis persistence is not an exactly-once payment ledger.

For upgrades: back up, build/test tagged images off-host, schedule the maintenance
window, stop app services (leave databases running), apply reviewed migrations using
the matching backend image, and start all matching app images. Old-image rollback
must be schema-compatible; never assume rolling down schema is safe. No zero-downtime
upgrade claim is made. Avoid mixing storefront/dashboard/backend versions.

## Checks actually run / deferred

Performed: source/config inspection, workspace typecheck, application builds (reported
in the current development checkpoint), shell syntax/whitespace and YAML structure
checks. Docker image builds, `docker compose config`, Caddy config execution, actual
HTTPS/cookie transport, DB migration/restore, S3 upload/CDN, Redis lock/event recovery,
service restart, resource/load, security and payment/order verification are **pending**.
Server-side tests/approvals stay deferred to deployment unless needed for development
continuity. Do not describe this packaging as production-ready or a completed install.
