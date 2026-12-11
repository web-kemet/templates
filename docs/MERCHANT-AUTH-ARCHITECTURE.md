# Merchant authentication and authorization — proposed architecture

This is a proposal, not an implemented security guarantee. The current merchant is a partial custom admin, not a production-complete back office.

## Current implementation and correction

Current authentication exchanges a staff email/password for a Medusa bearer JWT, checks `/admin/users/me`, and stores that token in an HTTP-only SameSite=Lax browser cookie. It checks staff identity for every protected page/action. Secure is set for forwarded HTTPS/explicit configuration. There is no persistent dashboard session store, token revocation, MFA, verified restricted-role matrix or staff account-management UI. The cookie's four-hour browser lifetime is not a guarantee that its backend JWT remains valid for four hours. Logout clears the browser cookie, not the issued token.

The overview had stale image-upload instructions and nonfunctional KPI placeholders. These were replaced with real product/offer counts, current task descriptions and links. Navigation now exposes Overview, Products, Add product and Discounts & offers; orders/customers remain clearly planned, rather than fake pages.

The reported Manage products sign-in bounce did not reproduce after fresh login in local tests: the actual button reached products in both languages and survived reload. Missing/expired cookies or JWTs and embedded-preview cookie restrictions remain possible, not proven causes. Login now explains the required session and suggests opening the preview in its own tab when sign-in immediately repeats. Cookies were not weakened to work around browser protections.

The session lookup previously collapsed backend 401, 403 and 404 into anonymous state. Only 401 now yields signed-out state. Permission denied, not found and service failures surface as errors without automatic logout; exact structured forbidden/error UX can be refined with the planned auth layer. This is not evidence that the user's particular bounce is resolved. Inspect request status, cookie presence/attributes, effective HTTPS host, token expiry and backend response in that browser, without logging tokens or passwords.

## Architectural options

1. **Medusa-native identities + custom session/authorization layer.** Reuse supported Medusa auth mechanisms and password hashing. Add durable sessions, verification/recovery delivery, MFA integration and backend permission enforcement. Maximum control and no separate identity directory, but the application team owns more security-critical workflows. Inspect installed-version policy coverage; do not assume a role enum automatically protects every Admin API.
2. **Dedicated OIDC identity provider + Medusa integration (recommended for production).** Delegate credential lifecycle, MFA/passkeys, recovery and optional SSO to a managed provider or maintained self-hosted identity service. Map immutable issuer+subject to a staff membership and integrate through a supported/custom server-side Medusa auth provider after verifying compatibility. Identity-provider login does not itself authorize commerce actions.
3. **Network-restricted staff admin/VPN + native auth as an interim deployment.** Reduce exposure while implementing the above. This is an additional perimeter, not a substitute for sessions, roles, MFA and API-level authorization. No hidden superuser credential shared by all staff.

Recommended logical boundary:

Browser → same-origin Next merchant BFF → identity/session verification → Medusa backend authorization → commerce services/database.

A separate IdP handles credential ceremonies. Persist staff/membership/permissions and audit data in appropriate backend modules. Store opaque dashboard sessions in a shared durable store. Do not create a second product/inventory database. Do not let the BFF be the only role gate if the same user can call Medusa's Admin API directly.

## Session design

- Browser holds a high-entropy opaque session ID only; HTTP-only, Secure, host-only, Path=/ cookie (use `__Host-` on production HTTPS), SameSite chosen for the deployed origin/IdP flow.
- Store only a hash of the session secret server-side, with staff ID, issued/idle/absolute expiry, auth strength, session/auth version and revocation state. Provider/backend tokens stay server-side, encrypted where persistence is necessary; never localStorage.
- Rotate session IDs after login, reauthentication and privilege changes. Define idle and absolute timeouts independently of provider token expiry; rotate refresh tokens with reuse detection where supported.
- Revoke sessions on logout, account disable, password reset, sensitive identity change and relevant role changes. Provide view/revoke-other-sessions UX.
- Preserve a sanitized relative return-to path on expiry; prevent open redirects. Separate 401, 403 and service failures; never silently loop users through login for missing permissions.
- Protect all state changes against CSRF and validate trusted Origin/Host/proxy configuration. Next server-action protections are part of this boundary, not the complete security model for every future route.

## Password / identity workflows

- **Change password:** authenticate the existing session, require current-password reauthentication (and MFA for privileged accounts), verify through the identity service, apply policy and breached-password checks, use maintained password hashing (Argon2id/scrypt/bcrypt per provider policy; never custom crypto), then revoke other sessions and notify the user. Never log passwords or return hashes.
- **Recovery:** generic responses, shared per-account/IP rate limits, cryptographically random short-lived one-use token stored hashed, approved HTTPS reset origin, no token in analytics/access logs where avoidable, atomic consumption, reset notification and session revocation. Recovery must not bypass MFA without a defined recovery policy.
- **Email/login change:** require recent reauthentication/MFA, verify new email before switching, notify old address, enforce unique normalized identifiers and update auth identity/profile consistently with rollback/reconciliation. Display name is not the login identifier. Do not trust email alone as immutable identity.
- **Invitations:** owner-authorized role-scoped invites with hashed expiring single-use tokens, verified delivery, optional domain rules and owner MFA. Prohibit public staff registration and client-chosen roles.
- Real email delivery and verified domain configuration are prerequisites. Current development notification sink does not provide these flows.

## Authorization model

Start with five role presets, expressed as explicit backend permissions rather than hard-coded UI flags:

| Role | Example scope |
|---|---|
| Owner | Staff, roles and security settings; business configuration; all commerce access |
| Manager | Approved commerce operations, no owner/security takeover |
| Catalog editor | Product content, media and explicitly granted price/publication access |
| Inventory operator | Location-scoped stock operations, no pricing or discounts |
| Support | Customer/order read access and explicitly approved support actions |

Permission examples: `product.read`, `product.update`, `price.update`, `stock.adjust`, `promotion.activate`, `order.refund`, `staff.invite`, `role.assign`. These are proposed application permissions, not a claim of native Medusa names.

Deny by default; enforce every API route/mutation/workflow and resource scope. Add location/tenant/object restrictions as needed. Prevent self-escalation and removal/demotion of the last owner. Require step-up authentication for role assignment, credentials, payouts/refunds and other sensitive actions. Hide unavailable controls as UX only; direct requests must also fail. Never grant broad shared-admin access behind restricted-looking menus.

## Reliability and acceptance

- Shared Redis/database rate limits across instances, anti-enumeration responses, trusted proxy/IP configuration, TLS/HSTS and strict CORS. Secret management/rotation, redacted logs, dependency/security updates, backup/restore and operational alerts.
- Audit actor, action, target, outcome and correlation ID for sign-ins, security changes and privileged commerce operations, without credentials/tokens or unnecessary customer PII.
- Test the full role×action matrix through direct API calls, not only browser visibility. Test customer-versus-staff and cross-resource isolation, disabled/deleted staff, privilege changes during sessions, expiry/rotation/logout/reset revocation, MFA/recovery, replay, CSRF, concurrent token use, outages and mobile/RTL/no-JS behavior where supported.
- Acceptance requires multi-instance/deployment tests, a working mail provider/IdP configuration and security review. The existing local UI/commerce tests do not establish these guarantees.

## Embedded-preview correction (subsequent investigation)

A cross-site HTTPS iframe test reproduced session loss with the previous SameSite=Lax configuration: login could not retain browser authentication for subsequent navigation. Earlier localhost checks were insufficient. The public sandbox host itself could not be reached from the test runner; this is a simulated TLS reverse-proxy transport to the actual dashboard, not a claim of inspecting the user's browser/network logs.

`merchant-cookie.ts` now centralizes cookie creation and expiration. The explicitly enabled `MERCHANT_EMBEDDED_PREVIEW=true` setting uses Secure + HttpOnly + SameSite=None + Partitioned cookies **only on secure requests**. Local HTTP remains Lax, and ordinary deployment defaults remain Lax. The current ignored preview environment enables this option. Logout expires the cookie with matching partition/security attributes. Do not enable this setting globally as a workaround for unrelated auth failures; deploy behind a trusted proxy that overwrites forwarded headers. Next server-action Origin/Host protections remain enabled. No token is placed in a URL or browser storage.

CHIPS support/privacy policies differ by browser. An embedded session is scoped to its top-level site; opening a standalone tab can require a separate sign-in. If an embedded browser blocks the required cookie entirely, a standalone trusted merchant origin is the fallback; this patch is not a complete cross-browser authentication or CSRF audit.

`pnpm test:merchant-embedded` uses real browser cookie behavior with a cross-site parent and HTTPS child origin, routing only the network transport to the local production dashboard. It verifies both languages: login, five real overview product rows, clicking Manage products, at least twelve real product rows, reload persistence, product-detail media controls, offers navigation, the browser actually sending its cookie, Secure/HttpOnly/None cookie attributes and emitted Partitioned attribute, logout cookie removal and return to sign-in. The harness does not assert the browser's internal partition-key metadata; it verifies the emitted attribute and observed behavior. Before-change failure is recorded in ignored `.local/embedded-before.log`, after-change passes in `embedded-after.log`. Existing local `test:merchant` also passes, including six widths/axe and no-JS login. Dashboard build and workspace typecheck passed.

The overview now includes a real recently-updated product list, rather than only a count/link. This does not add order/customer/role management or resolve the remaining production auth architecture requirements above.

## Follow-up: proxy-scheme dependency found

The user reported that bouncing persisted after the first cookie patch. A further defect was found in that patch: preview CHIPS was still conditional on `x-forwarded-proto === https`, even though TLS terminates upstream. The earlier iframe regression always injected that exact header, so it could not catch absent/rewritten proxy scheme headers. Against the old running build, the same iframe test with `TEST_PROXY_PROTO=http` failed before reaching the overview. Against the corrected build it passes both locales, including real product rows and navigation. This is a confirmed code/test defect, **not evidence that the actual user's proxy headers have been observed**; direct public-preview access from this runner remains unavailable.

`merchant-cookie-policy.ts` now treats explicit embedded-preview opt-in plus an `.e2b.app` preview hostname (Host or forwarded host) as secure-preview configuration independent of an absent/rewritten scheme header. Default deployments/local HTTP remain Lax unless separately configured. The preview host branch applies only with explicit opt-in; trusted proxy Host/forwarding enforcement is required for deployed use. Policy unit tests cover missing, HTTP, HTTPS and comma-separated scheme headers; integration tests cover both HTTPS and HTTP proxy scheme representations. Build, typecheck and existing merchant CRUD/auth/no-JS regressions passed.

Temporary preview diagnostics (`MERCHANT_AUTH_DIAGNOSTICS=true`, ignored local config only) emit host/forwarded host/scheme, fetch-site/destination, cookie count and one of `cookie-issued`, `cookie-missing`, `backend-unauthorized`, `authenticated`. They do not log cookie values, tokens, passwords, email addresses or query strings. These are needed to identify the *actual* user's remaining failure rather than claim another simulated pass closes it. Turn off after diagnosis; multiple-cookie presence is observable without logging secrets. No direct browser/network trace from the affected user has yet been captured.

Evidence: ignored `.local/proxy-scheme-before.log` (fails), `proxy-scheme-after.log` (passes), `auth-root-embedded.log`, `auth-root-merchant.log`, `auth-root-build.log`.

## Native login / verified browser round trip

The affected user confirmed Google Chrome in Arena's embedded preview. Live diagnostics showed successful credential/staff verification and issued Secure/None/Partitioned policy, but the following actual iframe navigation had no cookie. This confirms absence on the returning request, not whether Chrome rejected the response or Arena's intermediary removed/rewrote the cookie. Neither has been observed directly in the user's browser.

The login form now performs a native URL-encoded POST to `/api/merchant/login`, rather than a Next server action that could immediately render an authenticated dashboard from request-local cookie state. The route verifies same-origin Origin/Host and rejects cross-site requests (native handlers do not inherit server-action CSRF protection), limits input size/type, reuses the staff auth/rate limiter, sets the HTTP-only cookie on an explicit no-store 303 response, and redirects to `/api/merchant/session`. That separate browser GET must contain the cookie and pass staff verification before redirecting to the overview. Missing cookie produces a clear login-page persistence error, not a falsely authenticated overview. No credentials/tokens are put in redirect URLs. Current-Medusa-session revocation/IdP/role limitations remain unchanged.

The older `route.fulfill` iframe test could not correctly transport the newly introduced native redirect chain. It has been replaced by `test-native-auth.mjs`: a real local Node HTTPS reverse proxy with locally generated, ignored self-signed TLS key/certificate, two browser-resolved cross-site hostnames and ordinary browser navigation/redirect handling. It checks English/Arabic product overview/list/detail/offers, partitioned cookie emission, logout, a deliberately stripped-cookie response (must deny overview), and foreign-Origin login rejection. It does not contact or reproduce all behavior of Arena's live proxy. `test:merchant-embedded` now invokes this real-TLS harness. The generic browser launcher accepts optional extra resolver arguments for this test; web security remains enabled.

Dashboard build and workspace typecheck passed. Existing local merchant CRUD/auth/no-JS suite passed after the native login implementation; native TLS suite passed including logout and missing-cookie handling. Repeating all auth-heavy suites in one process can intentionally hit the unchanged 10-attempt limiter; a later combined rerun hit it and is not a new commerce/auth regression. Restart the development dashboard before further manual user testing to reset only test process state. Evidence: `.local/native-auth-{build,types,merchant,tls}.log` (the merchant log may contain the later rate-limited rerun).

The live user's result remains unconfirmed. Do not claim this proves proxy cookie delivery or browser acceptance in Arena. A fresh live login now provides a distinct verified-session or cookie-persistence outcome.

## Temporary disposable-cookie probe in affected preview

Because the user cannot access a standalone authenticated preview, the diagnostics-enabled login page now automatically tests cookie handling without requesting credentials. It creates a 60-second nonsecret JavaScript test cookie, checks its readability, asks an Origin-checked diagnostic endpoint to set a separate HTTP-only test cookie, and reports which test cookies return on the next credentialed request. Probe cookies are expired after the test; interrupted checks expire within 60 seconds. The endpoint returns 404 when diagnostics is disabled and never reads or returns the merchant token. The only probe log fields are three booleans.

Possible results distinguish browser storage unavailability, JS-readable cookie absent at server (request path), JS cookie arriving but server-set cookie not returning (response acceptance/delivery path), and both cookies working. The response-path result alone does not distinguish browser rejection from an intermediary dropping Set-Cookie. This is a diagnostic, not a bypass, auth replacement or a confirmed fix. The native TLS test now verifies both the working diagnostic and the deliberately stripped Set-Cookie diagnostic. Build and native TLS tests passed. Waiting for a diagnostic run in the actual affected browser.
