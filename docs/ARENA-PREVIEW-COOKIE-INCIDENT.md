# Live preview incident: merchant session cookies absent on incoming requests

## Confirmed affected context

Google Chrome, Arena embedded preview, protected E2B sandbox. A raw standalone sandbox URL is rejected by the traffic gateway for a missing `e2b-traffic-access-token` header. No user should supply or embed that token in this app or in a URL.

## Observations in the actual affected browser/server

- Medusa email/password and `/admin/users/me` staff verification succeed. Admin product API returns 12 products.
- Browser can create and read a disposable JavaScript cookie on the preview origin.
- Subsequent same-origin fetches explicitly use `credentials: include`.
- Actual server probe result: `{"browserReadable":true,"jsCookieReturned":false,"httpCookieReturned":false}`.
- Actual navigation requests likewise have no `bubbles-merchant` session cookie.
- Issued auth-cookie policy is Secure, HttpOnly, SameSite=None, Partitioned, Path=/.
- Native form POST followed by an independent GET session check confirms no cookie rather than rendering a falsely authenticated dashboard.

This localizes the failure to cookie attachment/forwarding in the live browser-to-preview request path. It is not missing Medusa seed/account setup. It does not establish which specific Chrome policy, intermediary, fetch interception or gateway component omits the cookies; that requires the affected browser network trace and/or Arena preview proxy inspection. JavaScript readability alone is not direct proof that a Cookie header left Chrome. Do not claim a specific Arena internal implementation was inspected.

## Action required outside this repository

Investigate Arena embedded preview's request credential/cookie handling. A cookie created by the iframe origin and a server-set cookie must return to that same origin's backend on allowed credentialed requests without exposing authentication tokens. If the preview intentionally filters cookies, provide a supported authenticated preview mode/origin which preserves them. Standalone access must use a platform-supported authenticated path, not an unprotected raw E2B link.

The app must not bypass staff auth, remove HttpOnly, put bearer credentials in URLs or hard-code a sandbox traffic token to compensate. Avoid further cookie-attribute changes without new live evidence.

## Local controls

`pnpm test:merchant-native-auth` uses real local HTTPS and a cross-site iframe. Normal cookie transport works; stripping Set-Cookie produces the expected response-cookie failure. Existing local staff CRUD/auth tests work. These control tests do not prove Arena's transport works. Live diagnostics contain no passwords, bearer tokens, Cookie headers or emails; disable `MERCHANT_AUTH_DIAGNOSTICS` after resolution.

The login copy now explains a transport failure and no longer tells the user to find an unavailable standalone-tab control. The application remains inaccessible through the affected live path; this incident is **not resolved** by that copy change.
