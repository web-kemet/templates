# Saudi unsigned document preparation

`apps/backend/src/lib/fiscal/saudi-unsigned-document.ts` provides an internal pure preparation function. It is not an issuance endpoint, order integration, signer, or authority submission adapter. Every result carries `submission_ready: false`.

## Implemented scope

- Structured Saudi supplier/customer addresses, VAT and commercial registration format checks; standard invoices require a buyer.
- Standard/simplified invoices and credit-note preparations (credit notes require original reference and reason).
- SAR only, one standard 15% VAT category, positive integer quantities, exact integer minor-unit arithmetic, half-up line tax rounding. Summed line tax must also match rounded category tax; ambiguous rounding allocations are rejected rather than silently adjusted.
- Strict required/allowed keys; bounded lines/quantities/text; calendar dates; canonical previous-hash encoding; unique line IDs; matching line/document totals; prepayment cannot exceed gross.
- Escaped UBL Invoice XML with invoice/credit type code, billing reference, supplied ICV/PIH references, parties, delivery, payment means, tax totals and payable amount.
- Separate five-field UTF-8 TLV base64 QR payload. This is **not** a Phase 2 QR, signed payload, or rendered QR image. It is not embedded as a purported compliant QR.

No discounts, exemptions, exports, debit notes, fractional quantities, currency conversion or arbitrary tax overrides are accepted. Unsupported cases fail closed. Pattern validation does not establish merchant registration or legal eligibility.

## Trust boundary

Caller-supplied ICV/PIH are serialized, not allocated or authenticated. There is no document-chain advancement, canonicalization, digest generation, certificate/private-key handling, signing, signing-key validation, or authority acceptance. This preparation is deliberately not connected to the simulation outbox: a caller must not submit it as an authority-ready invoice. No order state is changed and no invoice is issued.

## Verification

Backend build and `node --test tests/saudi-unsigned-document.test.cjs tests/zatca-simulation-client.test.cjs`: **10/10 passed**. Tests parse all four variants with a dedicated XML parser, check escaping/type/payable values, decode Arabic UTF-8 TLV lengths, and reject invalid monetary/structural inputs.

Independent UBL 2.1 XSD validation now passes for all four variants plus a partially prepaid invoice. Five negative controls (missing ID, missing lines, invalid decimal, missing currency attribute, wrong element order) are correctly rejected. The prior standalone-schema compilation failure is resolved by supplying the actual CCTS and XMLDSig namespace schemas through an umbrella schema. No imports are removed or replaced with stubs.

Reference resources are pinned by repository commit and SHA-256 in `scripts/fixtures/saudi-ubl21-schema-manifest.json` (phax/ph-ubl `85dfbf4235fc005eaa153e2c778f2784869ada5e`, phax/ph-xsds `ddd7cc49f2fd67a157750dc37e2a2fc1cb68afc1`). They retain upstream notices and stay in ignored `.local` storage. Python dependencies are validation-only, not application dependencies. After initial setup, checks run offline and fail if any cached reference is missing or changed.

Repeatable local check from the repository root:

```sh
python3 -m venv .local/saudi-ubl-validator
.local/saudi-ubl-validator/bin/pip install -r scripts/saudi-ubl-validation-requirements.txt
pnpm --filter @bubbles/backend build
.local/saudi-ubl-validator/bin/python scripts/test-saudi-ubl-schema.py --prepare
# Subsequent runs do not fetch resources:
.local/saudi-ubl-validator/bin/python scripts/test-saudi-ubl-schema.py
```

Reference-loader failure-path tests also pass (**5/5**): missing/changed cache, changed download rejection before writing, successful prepare, and offline reuse. Run them with the same Python environment: `python tests/saudi-ubl-schema.test.py`. The combined Node document/client/outbox/fiscal regression run passed **14/14**, including disposable PostgreSQL restart and ambiguous-outcome checks. The full consolidated suite was not rerun.

Initial `--prepare` uses the existing authenticated `gh` CLI to fetch only public, commit-pinned schema resources. It never calls an authority endpoint. The check validates the compiled application generator's output, not copied example XML. It is an explicit supplemental check (Python and cached reference resources required), not silently skipped inside the ordinary Node acceptance suite.

**XSD validity is not Saudi business-rule compliance or ZATCA acceptance.** This does not validate VAT applicability, supplied chain values, cryptographic signatures, onboarding, or authority clearance/reporting.

Signing, authority chain, Phase 2 QR, onboarding, trusted paid-order/refund integration, reconciliation, merchant UI and external acceptance remain separate unfinished work. No keys, authority calls, deployment, staging mutations or live-payment changes were used for this slice.

## Internal reservation-bound preview

The native fiscal module now has a read-only preview method checking the structured
parties, addresses and allocations against an actual immutable reserved snapshot.
It does not pin the entire XML or connect it to submission. See
[exact binding scope and legacy-address limits](SAUDI-SNAPSHOT-PREPARATION.md).
