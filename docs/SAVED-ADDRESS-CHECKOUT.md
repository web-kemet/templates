# Saved-address checkout

Status: implemented/local native-browser verification passed. Not a purchase, payment,
HTTPS or deployment acceptance record. Overall product estimate remains about 50%.

## Merchant/customer behavior

Signed-in customers with saved addresses in the **cart's region** see a saved-address
selector above the existing manual checkout address form. Guests continue to enter
addresses manually. Addresses outside the cart region are not offered. An address-book
read failure is disclosed without blocking manual entry. No fake address is selected.

The customer explicitly confirms replacing both the entered delivery and billing address,
then selects **Use saved address & calculate tax**. This applies a snapshot to the cart;
subsequent address-book edits do not silently change checkout. The manual address form
refreshes to the applied cart address so it can be reviewed/edited. Neither form edits
the original saved address. The account's verified native email is used, not an address
record's arbitrary email field. This does not mean mailbox verification is a checkout gate.

Application clears `checkout_delivery_revision`, calls the existing native tax calculation,
and requires a new delivery confirmation. It does not select shipping, reserve stock,
start payment, place an order or guarantee delivery eligibility. Existing checkout
revision and payment admission checks remain authoritative. Tax calculation can fail
after an address write: the UI reports that partial success and requires retry, rather
than pretending the cart was rolled back or taxes accepted.

## Server enforcement

`applySavedCheckoutAddress` is a same-origin Next server action, not a public address
lookup endpoint. It derives all of the following afresh:

- Customer and bearer from the verified server session.
- Cart ID from the current cart cookie, never a posted cart/customer ID.
- Native cart `customer_id`, which must equal the signed-in customer. An untransferred
  guest cart or another customer's cart is rejected before copying personal address data.
- Address list from authenticated `/store/customers/me/addresses`. The selected ID must
  occur exactly once. Deleted/foreign IDs fail; no lookup by posted customer or email.
- Countries from the cart region, rechecked at submission time rather than trusted from UI.

Only the normal checkout address fields are projected. IDs, customer bindings, labels,
metadata and address-record email are not copied into native cart addresses. The same
country, required-field, postal, phone and length validation used by manual checkout
applies. The selector contains only the signed-in customer's address labels/street/city;
no bearer or other customer's data is passed to client components. Generic failures do
not disclose whether an unavailable ID belongs to anyone else.

Cart ownership/address reads and writes are separate native requests, not one distributed
transaction; no global concurrency or payment lock guarantee is introduced. The feature
uses existing native checkout write/revision boundaries, and makes no promise to repair
arbitrary concurrent operator changes. The address-book read follows the existing paginated
account address service, not a new index/database.

## Evidence

- Whole-project typecheck and storefront production build passed.
- `tests/saved-checkout-address.test.mjs`: owned allowlisted projection, verified-session
  email, missing/foreign/deleted/ambiguous/unsupported choices, invalid postal/required/
  control-character data. Existing address-book and checkout validation regressions passed.
- Production EN/AR storefront against actual disposable PostgreSQL/Medusa passed:
  native signup/replay regressions, owned saved-address apply and native tax calculation,
  refreshed manual values, delivery revision invalidation, foreign address not listed,
  forged foreign address rejected with actual native cart address unchanged.
- Logs: `.local/saved-address-{typecheck,tests,build,browser}.log`. Browser fixture seeded
  an isolated real native market/product/cart/customer/address, no payment or email calls.

## Remaining gates

Full signed-in purchase → order/history → shipment/return/refund UI journey remains open.
The older cart-coupled account regression is now repaired and passes against disposable native Medusa; see [browser checkpoint](CUSTOMER-BROWSER-REGRESSION.md). Shared login/registration abuse protection, account-change scope,
full no-JavaScript journey acceptance, target HTTPS/Redis/workers and real provider tests
are not claimed here. VPS changes remain paused.
