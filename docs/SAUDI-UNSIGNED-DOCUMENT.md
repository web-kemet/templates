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

Independent UBL 2.1 XSD validation was attempted using local-only schema resources from phax/ph-ubl commit `85dfbf4235fc005eaa153e2c778f2784869ada5e`; that distribution omits a resolvable core-component schema location for the standalone validator. Schema compilation failed before document validation. **Do not claim XSD validation, Saudi business-rule compliance, or ZATCA acceptance.** Reference files and Python validation dependencies remain local only, not application dependencies.

Signing, authority chain, Phase 2 QR, onboarding, trusted paid-order/refund integration, reconciliation, merchant UI and external acceptance remain separate unfinished work. No keys, authority calls, deployment, staging mutations or live-payment changes were used for this slice.
