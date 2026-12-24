# Discounts: read recovery and native form access

## Bounded scope

This follow-up corrects the existing discounts screen. It does not replace the native promotion engine or widen the agreed order-wide percentage/manual-code/automatic/scheduling scope.

- Promotion-list read errors now render a localized alert and an explicit retry link, preserving the bounded current page. They no longer escape into a generic route error.
- Existing authentication is required before the recoverable read. No authentication, origin checks or promotion ownership/stale-state rules are bypassed.
- Failed reads do not display a misleading zero count or an empty catalog. Creation is temporarily hidden until the merchant can inspect existing discounts, reducing blind duplicate attempts after an unconfirmed save.
- Empty first pages explain draft creation and the activation requirement. Empty later pages have an explicit first-page link. Invalid page input falls back to page one; the existing upper bound remains.
- Loaded records have the shared localized range display. Existing pagination uses native links, including without JavaScript.
- Conflicting `error` and `saved` query flags no longer show a success banner alongside the failure notice. These URL notices are feedback, not evidence of persistence.
- The existing broad save-error notice now honestly says saving was **not confirmed**, and asks the merchant to reload/check saved discounts before retrying. A request may have committed before its response was lost; scheduled edits can also involve multiple native writes. This wording does not add transactionality, rollback, automatic retries or durable idempotency.
- Discounts now use matching `same-origin` metadata and response-header referrer policies, following the protected product and order forms. Native no-JavaScript posts retain an acceptable same-origin Origin while the page URL remains withheld from external origins. No origin allowlist is widened.

Existing draft creation, inactive-only editing, confirmation-code activation/deactivation, campaign timestamps/shared-campaign restrictions and advanced-offer read-only guards remain in place.

## Failed-save retention follow-up

Create/edit/status forms now use bounded server-action state. Code, percentage, mode, UTC dates and status confirmation text are retained on failed saves; password/file/arbitrary fields are not returned. Validation links mark and focus affected controls. Confirmation checkboxes must be checked again. Fieldsets and localized submit controls disable while pending. Stale success notices are cleared on an inline failure, and confirmed retries follow the original success redirect.

Writes retain the native payload and guards. A failure after any native write dispatch is conservatively **unconfirmed**, including a later rejection in a multi-step schedule edit. No rollback, atomic campaign/product transaction or durable idempotency is claimed. A pre-dispatch stale/advanced/active/confirmation refusal retains text without writing. The original one-argument action remains available for existing consumers.

Focused tests exercise the actual transpiled action/state modules with synthetic native dependencies. Browser checks cover EN/AR/TR retained code/percentage/mode/UTC dates, linked validation/focus, stale-success removal, successful retry and a no-JavaScript rejected create with retained values. Full backend read outages still use the separate list-unavailable recovery screen; this is not browser offline storage or crash/session recovery.

## Checks and limits

Local results: dashboard typecheck and production build pass; 12 promotion/validation/title/setup tests and 8 product-save action tests pass. The full 40-route production fixture browser suite passes with the added discounts recovery and no-JavaScript rejection/retry checks, alongside existing setup/list/product-editor regressions.

The production browser suite exercises actual dashboard routes/components/actions with a **synthetic admin transport**. Added discount checks cover EN/AR/TR empty and out-of-range states, retry on the same page, no creation controls on a failed read, malformed page fallback, pagination, 320/390/1440px widths, axe accessibility, and a no-JavaScript rejected create submission followed by read recovery. The no-JavaScript check deliberately rejects the promotion mutation while list reads remain available: the action must retain text rather than be rejected by Next origin validation. It does not claim a real discount was created.

The existing promotion validation tests cover code/percentage/mode constraints, advanced-offer read-only behavior and UTC schedule/calendar/window rules. The shared production browser suite also reruns setup, list and product-editor regressions. Dashboard TypeScript and the unmodified-adapter production build are checked separately.

```sh
pnpm --filter @bubbles/dashboard typecheck
node --experimental-strip-types --test tests/promotion-validation.test.mjs
NODE_OPTIONS=--max-old-space-size=1536 node scripts/test-turkish-dashboard-browser.mjs
NODE_OPTIONS=--max-old-space-size=1536 pnpm --filter @bubbles/dashboard build
```

No connected staging cart, target database, real promotion schedule expiry, payment, provider, deployment or external account is exercised. **C01 connected cart/schedule acceptance remains open.** No VPS/staging writes, redeployment, credentials or spend; the 28 backlog IDs and canonical 63.5/100 planning score remain unchanged.
