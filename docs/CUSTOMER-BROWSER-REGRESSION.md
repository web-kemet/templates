# Customer account/cart browser regression — restored

Status: full existing EN/AR **account/cart/address** regression passes against a production
storefront and disposable native Medusa/PostgreSQL. This is **not** a paid purchase,
populated-order lifecycle or target HTTPS acceptance record. Overall progress stays about 50%.

## Repaired assumptions, no skipped assertions

`scripts/test-customer.mjs` no longer requires `bubbles-olive`. It reads the configured
native market and a bounded real Store API product list, then selects a published
priced, purchasable variant's product. An explicit fixture handle may be supplied. An
absent eligible product fails before customer creation: there is no invented catalog,
automatic reseed or skip of the cart assertions. The disposable verification used a
real native published, priced, unmanaged-stock product in its own database.

Add-to-cart now intentionally stays on the product page. The regression waits for the
**browser-verified success message**, follows the cart link, then verifies native cart
ownership and that the actual added variant/quantity survived registration/cart transfer.
It does not restore the obsolete redirect behavior merely to satisfy a test.

Address forms choose an actual configured country rather than assuming Saudi-only
fields. The transferred cart then receives the customer's saved address through the
real checkout form; native shipping/billing city and invalidated delivery revision are
checked, along with refreshed manual inputs and checkout accessibility.

## Passed checks (both EN and AR)

- Rejected login has generic feedback and creates no customer session cookie.
- Real add-to-cart, signup, persisted customer session and guest-cart transfer, retaining
  the chosen variant and quantity. No cart-transfer warning is tolerated.
- Profile edit/reload; private/no-store response, HttpOnly/SameSite cookie and no customer
  bearer in `document.cookie` or localStorage.
- Owned address create/edit/remove; second signed-in customer's forged deletion rejected,
  first customer's address preserved.
- Owned saved-address checkout, actual native cart association and delivery invalidation;
  tax success required, not silently skipped.
- Six widths (320/390/768/820/1024/1440), automated WCAG checks and no captured hydration/page errors.
- Logout clears customer/cart cookies; stale profile form is rejected after logout.
- Native login without JavaScript; invalid session renders guest, not profile data.
- Genuine **empty** history on newly created customers. No seeded order is represented
  as a completed purchase.

The enclosing disposable run additionally repeated interrupted-registration recovery,
wrong-password/profile-overwrite protection, foreign saved-checkout-address rejection,
merchant/customer HTTP isolation and native owned-order HTTP reads. Those are distinct
from populated order **browser** acceptance. No payment/email traffic was performed.

## Running the maintained script

Use only a dedicated development/test installation and private test credentials—not a
client production installation. The script creates uniquely named test customers and
carts, changes their addresses/profile, then soft-deletes only its recorded customer IDs.
Native auth identities/carts/audit can remain in a persistent test database; the verified
run used a disposable database instead. Cleanup credentials are required before customer
creation; they are never printed. Partial failures must be inspected, not globally reseeded.

Existing local development defaults remain `pnpm test:customer`, with the Store API key
from `apps/storefront/.env.local` and cleanup credentials from ignored `.local/accounts.json`.
For an already-provisioned isolated stack, these optional variables select its endpoints:

| Variable                        | Purpose                                                                                                               |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `CUSTOMER_TEST_BASE_URL`        | Actual storefront origin, default `http://127.0.0.1:3000`                                                             |
| `CUSTOMER_TEST_BACKEND_URL`     | Native Medusa origin, default `http://127.0.0.1:9000`                                                                 |
| `CUSTOMER_TEST_PUBLISHABLE_KEY` | Store API publishable key (not an admin secret)                                                                       |
| `CUSTOMER_TEST_PRODUCT_HANDLE`  | Required eligible fixture product if specified; otherwise discover in first 100 native products                       |
| `CUSTOMER_TEST_ACCOUNTS_FILE`   | Private JSON file in existing `{ "admin": { "email": ..., "password": ... } }` format; no password in argv/env values |

The cookie helper follows the running storefront's embedded-preview setting. Match
`STOREFRONT_EMBEDDED_PREVIEW` when overriding the application environment. This test
does not bypass auth, implement demo mode or change parked embedded-preview behavior.

## Evidence and remaining gate

Latest full run: `.local/full-customer-browser.log`, production Next.js storefront +
actual isolated native backend, not a synthetic admin adapter. Screenshots remain under
ignored `.local/ui-checks/customer-{en,ar}.png`. Script syntax/format checks passed.

Still open: populated owned-order detail/shipment/return/refund browser journeys,
actual approved payment sandbox → order/history, full no-JavaScript checkout, real
email, shared login/registration abuse protection, deployment HTTPS/Redis/storage/workers
and final security/load/restore acceptance. VPS changes remain paused. The local script's
successful login is not proof of secure-cookie behavior behind the future CloudPanel proxy.

## Populated order follow-up

The separate maintained `scripts/test-customer-order-browser.mjs` now passes against
actual disposable Medusa fixture orders: EN/AR native login/history/detail, exact totals,
other-customer and anonymous rejection, no-JavaScript detail, narrow/wide layouts and
axe. It is intentionally separate from empty-history assertions for new accounts.

Set `CUSTOMER_TEST_BASE_URL` to the matching production storefront and
`CUSTOMER_ORDER_TEST_FIXTURE` to a private JSON file, outside Git, with this shape:

```text
{ cases: [{ email, password, order_id, display_id, title, total, currency }],
  other: { email, password } }
```

Supply actual JSON values privately, not this illustrative shorthand. `cases` must be
owned native unshipped/unenrolled fixture orders and `other` a different native customer;
the script performs real normal logins and read-only order checks. No credentials are
printed or passed in argv/env values. Run only against a dedicated test installation.
The verified run used two fixture orders tested in both locales; all order data came
from the real backend, not intercepted/synthetic browser responses. The fixtures do not
establish a paid purchase, shipment, return decision or bank refund. Those end-to-end
states remain open. Log: `.local/populated-customer-browser.log`.

Current overall estimate is **about 60% (55–65% planning range)** after the explicit
master-model reassessment; earlier 50% statements above record the earlier checkpoint.
