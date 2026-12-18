# Native customer directory (read-only)

Status: locally verified; not deployed acceptance and not complete customer management. Overall estimate remains ~67%, not production-ready. Authoritative status: [Current checklist](CURRENT-CHECKLIST.md), C11.

## Delivered boundary

Authenticated merchant-user GET routes `/admin/merchant-customers` and `/admin/merchant-customers/:id` project live native customer, saved-address and customer-ID-linked order records. EN/AR dashboard routes offer literal Turkish-aware name/company/email search, native guest/account record filter, directory paging, profile, address paging and order paging. There is no email-based order matching or synthesized guest record. Native `has_account` is not identity verification, email verification or marketing consent.

Read-only repeatable-read transactions, two-second statement deadline, bound queries, strict parameter shapes/keys, limits of 25 customers/addresses and 20 orders, and offsets at page boundaries through 10000 constrain reads. Projections cap/sanitize text and flag shortening; no groups, authentication state, metadata, provider payload or mutations are exposed. HTTP responses are private/no-store/no-referrer/noindex. Authentication is not bypassed by the browser fixture.

Orders exclude drafts/deleted records and show each currency separately. Current-version native summary amounts use exact decimal strings and prefer raw amounts; absent, corrupt or duplicate current summaries produce unavailable accounting rather than invented zero or duplicated order rows. Current order value, paid and refunded totals remain separate, not lifetime value, FX aggregation, sales, bank settlement or legal invoices.

## Local evidence

- `tests/merchant-customers.test.cjs`: five tests for actor admission before DB access, strict filters, literal search, exact/unknown accounting and bounded safe projections.
- Disposable `scripts/fixtures/native-merchant-customers.cjs`: native customer/address/order model records, same-email guest/account separation, customer-ID-only order scope, literal Turkish wildcard search, page boundaries, draft/deleted exclusions, secret omission, raw exact decimals, multiple currencies, duplicate-summary ambiguity and unchanged native profile.
- `scripts/test-merchant-customers-browser.mjs`: real server pages/components in an isolated production Next fixture, synthetic authenticated adapter; EN/AR search/filter/paging/detail, empty/errors, escaped injected markup, exact large decimals and unknown accounting, 320–1440px/RTL, axe, headers and no-JavaScript navigation. Does not prove deployed sessions/HTTP/database access.
- Included in `pnpm test:acceptance:release`; `pnpm test:merchant-customers` runs the focused build/unit/browser subset. Disposable native suite remains separate because it rebuilds `.medusa/server` and must not run concurrently with a backend build.

## Open

Customer creation, profile/account/address edits, deletion/retention requests, identity/password changes, marketing consent, full discount/collection/category management, Turkish dashboard localization, and deployed authenticated acceptance are **not delivered** by this slice. They require separate native workflow/ownership/validation and acceptance work. No merchant DB, gateway or email provider was contacted by local verification.
