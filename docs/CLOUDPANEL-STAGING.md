# CloudPanel staging candidate

**Status:** source configuration, not deployed acceptance. The operator has authorized
isolated staging on the shared VPS after a restorable snapshot; Docker is installed.
Do not replace global Nginx, restart existing sites or reuse their data services.
Overall delivery estimate remains about **60%**, not a readiness score.

For no-card persistent local media, follow [LOCAL-MEDIA-STAGING.md](LOCAL-MEDIA-STAGING.md).
S3 remains optional. On the current shared VPS override occupied defaults with
storefront **23100**, dashboard **23101**, backend **23900**, all loopback-only.

## Topology

Use **only** `sh scripts/compose-cloudpanel.sh …`. It selects
`deploy/compose.cloudpanel.yaml` as a standalone entrypoint, reusing service settings
from `compose.yaml` through Compose `extends`. **Do not combine the files with two
`-f` flags:** that would reintroduce the dedicated-host Caddy service on 80/443.

| Existing CloudPanel HTTPS site | Loopback target (default) | Reference location |
|---|---|---|
| Storefront host | `127.0.0.1:13000` | `deploy/cloudpanel/storefront.location.conf` |
| Dashboard host | `127.0.0.1:13001` | `deploy/cloudpanel/dashboard.location.conf` |
| Backend API host | `127.0.0.1:19000` | `deploy/cloudpanel/backend.location.conf` |

All three distinct hostnames are still required. CloudPanel owns certificates,
80/443 and HTTP→HTTPS redirects. No Caddy container or published database/cache
ports exist in this entrypoint. PostgreSQL and a **new dedicated authenticated Redis**
use project-owned Docker volumes/network; Next servers call `http://backend:9000`
internally. Browsers use HTTPS hosts and relative paths, not these loopback targets.
The app processes stay non-root as specified in the shared Dockerfile.

Loopback is not isolation from other host users/processes or Docker networks.
Only trusted operators may have host/Docker access. Verify a current patched Docker
Engine: older engines have had localhost-publishing exposure caveats. Check actual
external IPv4/IPv6 reachability and Docker firewall interaction; UFW alone is not proof.

## Required approval before touching the shared VPS

Confirm the following outside secret-bearing chat/logs:

- [ ] Current CloudPanel/site configurations, existing databases and media are backed
  up off-host; a restore has been tested or an operator-approved restore procedure exists.
- [ ] Record existing sites/services, listening ports, resource use, Docker/firewall
  state, certificate paths, Nginx version/modules and effective real-IP configuration.
  No product port may collide with an existing listener. Review remaining RAM/disk;
  Compose limits are budgets, not reserved resources. Prefer building images elsewhere.
- [ ] Preserve a copy of the exact pre-change Nginx configuration and a known-good
  prior product image tag (for upgrades). Assign a maintenance window and rollback owner.
- [ ] Explicitly approve Docker installation and its firewall effects if absent,
  plus **additive** product sites/snippets only. No replacement of global Nginx config,
  no changes to unrelated Node sites, shared Redis, CloudPanel services or certificates.
- [ ] Confirm three hostnames, staging-only storage, private operator access method,
  and a fixed VPN/operator source IP for the initial allowlist. Never send credentials.

## Operator procedure after approval

1. Prepare a private `deploy/.env` following [operator environment](OPERATOR-ENVIRONMENT.md).
   Keep a stable, unique project name. Use installation-specific secrets and either a dedicated S3 bucket or persistent local media.
   Optional `CLOUDPANEL_*_PORT` values change the loopback ports; update the Nginx
   references to match. `TLS_EMAIL` is unused by this topology; CloudPanel manages TLS.
   Existing payment and order-email gates remain unchanged/off. Do not add arbitrary
   payment environment lines and assume they enable a provider.
2. On a Docker-capable build/test host, validate the **resolved** graph privately:

   ```sh
   sh scripts/compose-cloudpanel.sh config --quiet
   sh scripts/compose-cloudpanel.sh config --services
   sh scripts/compose-cloudpanel.sh build backend
   sh scripts/compose-cloudpanel.sh build storefront
   sh scripts/compose-cloudpanel.sh build dashboard
   ```

   Expected non-tool services: postgres, redis, backend, storefront, dashboard; **no
   proxy**. Tools run explicitly. Do not share rendered `config` output: it contains
   interpolated secrets. The workspace did not have Docker or Nginx installed, so
   local YAML/shell checks are not substitutes for these commands or `nginx -t`.
3. Start only the isolated data services initially:
   `sh scripts/compose-cloudpanel.sh up -d postgres redis`.
   Follow [fresh installation](FRESH-INSTALLATION.md) using this wrapper instead of
   `scripts/compose.sh` for every command. Fresh migration/provisioning and protected
   first-merchant creation are explicit tools, not automatic seeding. For existing
   data, restore a staging copy and review migrations first—do not use fresh-install
   commands indiscriminately. Keep the first merchant credential file private (0600),
   outside Git; never pass its contents on the command line.
4. After provisioning, set the real native publishable key in the private env and
   start `backend storefront dashboard`. Confirm their health locally. Inspect
   container/host bindings: no wildcard/IPv6 publications, no 80/443 conflicts and no
   host publication of 5432/6379. Do not expose an unprovisioned installation.
5. In CloudPanel, prepare **new product sites only**, with their own certificates.
   Retain panel-managed ACME/redirect/certificate directives. Review panel-generated
   Varnish/cache/try_files/PHP/upstream locations: the product HTTPS sites must proxy
   directly to the intended loopback ports, not via a panel cache or an old upstream.
   The supplied files are reference snippets, **not drop-in full CloudPanel vhosts**.
6. Have the operator install reviewed copies of `deploy/cloudpanel/http-limits.conf`
   in the existing Nginx **http context once**, then the access/common snippets under
   `/etc/nginx/merchant-staging/`. This path is an explicit proposed destination, not
   something these repository scripts create. Add the real fixed VPN/operator IP to
   `staging-access.conf` before its final `deny all`; it otherwise denies everyone.
   Replace only each product HTTPS site's `location /` with the corresponding
   reference. Resolve duplicate locations/directives and include paths deliberately.
   Keep certificate validation exceptions owned by CloudPanel; audit all other
   product-site locations so auth/API traffic cannot bypass the allowlist or limits.
7. **Before any reload:** run `nginx -t` and review the effective configuration locally
   (it may include secrets). If it fails, restore proposed files; do not reload. After
   success and approval, use CloudPanel's supported reload mechanism, not a server
   restart. Check all pre-existing websites immediately afterward.

## Proxy and abuse boundary

The reference assumes clients connect **directly to CloudPanel HTTPS**. It overwrites
Host/forwarded host/protocol/port/IP and clears `Forwarded`; it does not pass an
untrusted forwarded chain. Audit inherited `real_ip_header`/`set_real_ip_from`: the
edge rate/allowlist key `$remote_addr` is safe only if it reflects a real peer or an
explicitly trusted, verified hop. Do not broadly trust the Internet. CDN/load-balancer
or Varnish topologies require separate review; do not apply this recipe unchanged.

Initial limits cover **all product routes**, including POST/PUT/PATCH/DELETE, rather
than a fragile auth-path-only regex. They are conservative staging budgets shared by
NAT/VPN users, not a proven production tuning. Public provider callbacks are intentionally
blocked by the staging IP allowlist; add narrowly reviewed provider ingress only during
separate payment/email acceptance. Do not remove staging restrictions just to make a
webhook succeed. Nginx edge 429s need not carry the backend's Retry-After header.

Enable the independent database-backed auth guard only after its migrations/secret
are configured; see [auth protection](AUTHENTICATION-ABUSE-PROTECTION.md). Its socket
peer is still the Next server or proxy, not the browser IP. Do not change backend
identity logic to blindly trust forwarded headers. Both layers serve different roles.

No proxy cache is permitted for sessions/order/admin responses. Secure cookies remain
enabled and embedded-preview exceptions disabled. Validate login and Server Actions
under the actual HTTPS origins; never bypass authentication to debug proxy behavior.

## Connected acceptance and rollback

- [ ] Allowed VPN/operator client can access all three intended HTTPS sites; other
  clients cannot. TLS and redirect chains match hosts; anonymous admin API is denied.
- [ ] Login/logout, recovery cookies, CSRF/origin rejection and Server Actions work in
  both frontends; spoofed forwarded headers cannot change allowlisting or edge quotas.
- [ ] Direct public IPv4/IPv6 access to all product loopback/data ports is refused;
  edge limits trigger safely and recover, without interrupting unrelated sites.
- [ ] DB/schema, dedicated Redis/background jobs, durable S3/media, owned customer
  order journeys and merchant writes work. Actual gateway/inbox tests remain separate.
- [ ] Resource use, container restart, off-host backup and isolated restore are checked.

**Rollback triggers:** unrelated-site regression, wildcard publication, broken auth,
failed migration, unhealthy containers or unacceptable resource pressure. Stop new
product traffic and restore only the product Nginx snippets/vhost from the reviewed
backup; test then reload. Stop only the product services via this wrapper. Never use
`down -v`, volume pruning, global Docker cleanup, or restart shared host services.
Code rollback uses the prior matching image tag; database schema rollback requires a
reviewed compatible migration or restoring the staging DB backup—not merely changing
an image. Preserve logs/evidence privately and verify existing sites again.
