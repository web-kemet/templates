# Market tax setup and calculation audit

## Country-profile follow-up

The existing single-country market selection now derives a server-side tax/fiscal
profile: Türkiye/KDV, Saudi VAT with ZATCA requirements, US state/local sales-tax
review, or a generic local review. Existing rate references remain suggestions;
saved rates (including zero), advanced providers and rules remain authoritative
and are not overwritten by selecting a country. No new tax engine was added.

The EN/AR/TR setup shows the country-specific requirements. Saudi setup explicitly
states that ZATCA issuance remains unavailable; VAT calculation does not activate
signed XML, QR or submission. See [fiscal implementation boundary](FISCAL-SANDBOX-LEDGER.md).
The US is excluded from the simple country-rate form, and backend commands refuse
both guided and manual country-wide US default-rate writes. Existing US settings
remain unchanged. Actual US registration/jurisdiction/product rules and their
merchant setup are **not implemented by showing this profile**.

Backend build and all workspace typechecks passed. Country-policy/localization
and actual component server-rendering checks passed (the rendering checks are
not interactive browser acceptance). The full disposable native workflow suite
passed, including actual guided market taxes, country-profile projection and
US-write refusal with unchanged tax configuration. Evidence remains private in
`.local/country-tax-*.log` and `.local/checkout-native-schema-market-tax.log`.
No deployment, provider keys, staging data, tax-rate live verification or legal
acceptance occurred. The historical status below is not a new completion score.


## Status and scope

Source/local implementation only; **no redeployment**. Overall completion remains
approximately **61% (55–65%)**, not tax/compliance or launch acceptance.

The audit found existing native Medusa tax arithmetic and manual country-rate,
market-automatic-mode and price-inclusion controls. The missing merchant workflow
was connecting these controls, supplying reviewed guidance and testing actual
native calculation together. No replacement tax engine or external paid service
was added.

## Guided setup implemented

Commerce settings → **Set up automatic tax for a market**:

1. Select an existing single-country market. Country names are localized.
2. Fields fill from its saved simple system country rate first, including **0%**.
3. If no saved rate exists, reference suggestions are available for Turkey (20),
   Saudi Arabia (15), and UAE (5). These constants are explicitly **not live or
   independently verified current rates**. Authority homepage links are provided
   for merchant verification; no claim that those pages were fetched or checked.
   These are editable starting points, not a determination of legal applicability.
4. Unsupported countries get **no suggested rate**, never implicit zero. A generic
   editable tax label and generated internal country code avoid requiring the
   merchant to invent technical codes.
5. Review registration, product/shipping treatment, rate and inclusive/exclusive
   pricing; explicitly confirm responsibility, automatic calculation and saving.
6. Native country tax workflows save the default rate; native region workflow
   enables automatic calculation and saves the selected inclusion preference.

The guide does not change the store's default market/currency or attach countries
to another market. Country tax rates are shared country-level configuration and
can also affect other markets using the same country. No updates occur merely
because the merchant selects a market or views a reference suggestion.

## Safety boundaries

- Existing revision check and commerce-settings lock retained.
- Server validates market/country membership; guided setup permits exactly one
  country, an existing market price preference and explicit automatic enablement.
- Advanced provider, province/subregion, multiple/ambiguous default rates,
  combinable rates, product-specific rules and invalid stored rates are not
  overwritten by the guide. Existing advanced/manual configuration remains.
- Names/codes use existing bounded plain-text validation. Rates must be finite
  0–100 with at most four decimal places. A blank rate now serializes as null,
  not JavaScript's `Number("") === 0`; backend rejects null.
- Switching the guided market resets edited fields and confirmations, so a rate
  edited for one market is not carried silently to another.
- Two native workflows are **not a cross-module atomic transaction**. If the rate
  saves but updating the market mode fails, the error is shown and the merchant
  must reload/check both settings before retrying. UI explicitly explains this.

## Calculation evidence

The new disposable native fixture saves settings through `saveCommerceSettings`,
then runs actual Medusa `updateTaxLinesWorkflow` on carts with native product/variant
references and shipping addresses. It checks, using synthetic 20% tax:

- Two items at 10 plus shipping 2, tax-exclusive: tax **4.40**, total **26.40**.
- With a 2 line discount: tax **4.00**, total **24.00**.
- Tax-inclusive item/shipping prices: total **26.40**, included tax **4.40**.
- Explicit zero rate: tax **0**, total **22**, saved zero remains zero.
- Confirmation, stale revision, market/country mismatch, invalid rates and advanced
  rule protections. Unrelated country settings are unchanged.

The fixture tests native calculation against directly created native cart lines;
it is not a real storefront purchase or a legal-rate test. Region price preferences
are saved/read through native workflows; this does not assert a live storefront
price-display acceptance. No real payment, refund or authority API calls occur.

Existing native refund regressions separately cover original paid tax/discount
allocations, inclusive/exclusive parity, explicit shipping reimbursement, rounding
and no double refunds. They are rerun with the complete disposable native suite;
no refund arithmetic or provider activation was changed by this increment.

## Remaining limits: do not call global automatic taxation complete

- Multi-country guided setup, per-product reduced/exempt rates, province/state
  rules, registration thresholds, cross-border/place-of-supply rules and automated
  rate updates are not implemented by this guide. Advanced configurations require
  separate review; country alone never establishes the merchant's obligations.
- Existing unreviewed/manual markets are not automatically repaired or newly
  payment-blocked by this source change. A market with automatic mode but missing
  tax rules still needs explicit setup/review; do not infer a tax-free business.
- No tax registration, returns filing, invoicing certification or legal advice.
- Staging storefront checkout/payment/refund acceptance remains pending, along
  with the original staging CSV failure and PDF/DOCX policy document import.

## Local checks

- Backend and dashboard production builds: PASS; dashboard typecheck: PASS.
- Focused tests: **33/33 PASS** across tax guidance, import/export, checkout quote
  and refund tests. Covers saved zero, missing rates and advanced guards.
- Existing Next/Chromium regression: **PASS**, extended with the real guided component and
  server action, synthetic authenticated adapter: EN/AR/TR, 320/390/768/1440px,
  reference/saved/unknown states, field reset, advanced/multi-country protection
  and confirmed zero submission.
- Disposable PostgreSQL native suite: **PASS (exit 0)**, including new market tax
  fixture and existing checkout/refund regressions. Paid allocation evidence includes
  10.80 per-unit + explicit 0.40 shipping, and fractional 21.775/0.225 paid buckets
  conserving a 22.00 capture after refunds. Synthetic providers only.
