# Saudi production issuer

## Scope and release boundary

This is a separate, opt-in issuer over the immutable native Saudi order/refund sources. It adds production identity preparation and certificate activation, transactional invoice numbering/ICV/previous-hash linkage, SDK signing and validation, durable dispatch/receipts, explicit uncertain-outcome reconciliation and authenticated XML/printable customer documents. Simulation identities, signatures and submissions are never promoted.

**Code completion and local SDK validation are not ZATCA approval.** No real authority request, merchant certificate activation, production deployment or live-payment admission was performed during implementation. An operator must obtain the current official SDK, approved production certificate and CA fingerprints through trusted channels and complete authority/legal acceptance before enabling this installation. The SDK compatibility result below is historical, not a claim that its rules are current.

## Operator setup

1. Back up the database, preserve the installation ID and encrypted vault keyring, and run backend migrations, including `Migration20261231010100`. Fiscal history is append-only; do not delete, edit, renumber, reset counters or restore an older database independently of the authority state.
2. Configure the existing fiscal owner/password-step-up and vault settings. The production issuer reuses the installation vault keyring, but authenticated encryption contexts distinguish production identities, private keys, tokens and secrets from simulation/payment fields.
3. Configure production native accounting intake and an explicit `SAUDI_ORDER_DOCUMENTS_START_AT` cutoff. Existing source documents remain source evidence, not customer invoices. The merchant explicitly issues each reviewed source with the correct simplified/standard type and verified business buyer; issuance is not automatic on payment capture. Credit notes require their original issued document; standard originals must clear first.
4. Install the vendor's complete licensed SDK outside Git, read-only. Set absolute `SAUDI_ZATCA_SDK_HOME`, `SAUDI_ZATCA_JAVA`, exact `SAUDI_ZATCA_SDK_VERSION` and `SAUDI_ZATCA_SDK_SHA256` (JAR SHA256). Its `Apps`, `Data` and `Configuration` layout must match the wrapper. Treat the whole distribution/rules as trusted operator-managed code; only the JAR checksum is checked automatically. Do not download code using merchant form values.
5. Use a secp256k1-compatible Java 11 runtime. The Docker build supplies Temurin 11. Java 17's default EC provider did not support this certificate curve in the tested SDK. Signing requires Linux tmpfs (`SAUDI_PRODUCTION_SIGNING_TMPDIR`, default `/dev/shm`), restricted ephemeral files and no swap/core-dump leakage. Keep SDK plaintext material and diagnostics out of logs/backups. The wrapper cleans per-call key files; a crash requires tmpfs cleanup/restart. Secure the host against privileged inspection.
6. Set `SAUDI_PRODUCTION_TRUSTED_ROOT_SHA256` to a JSON array of independently verified lowercase DER certificate SHA256 fingerprints. Never trust a root simply because it came with a merchant upload. Enable `SAUDI_PRODUCTION_ISSUER_ENABLED=true` while leaving `SAUDI_PRODUCTION_SUBMISSION_ENABLED=false` until authorized. `deploy/compose.saudi-production.yaml` is an explicit overlay template, not an automatic deployment or payment-admission change.
7. Under **Settings → Invoicing → Saudi production invoicing**, prepare the seller/EGS identity and export its CSR. Seller and standard buyer require a four-digit additional address number. Complete the authority's mandated compliance/onboarding workflow externally, then activate only the resulting production CSID token, API secret and certificate chain. The application does not pretend that generating a CSR completes onboarding. Activation checks private-key match, validity, trusted chain/root, production certificate template, EGS identity and seller VAT bindings. Compliance/simulation certificates fail closed. Root rotation and certificate renewal require independent operational review; identities are immutable versions.
8. Enable submission only after approved acceptance. Newly signed documents have one scheduled reporting/clearance attempt; the worker runs each minute, at most five documents. Review reporting deadlines operationally. There is no live payment gate change in this feature.

## State, failure handling and archives

- An installation advisory transaction lock serializes numbering and hash-chain allocation. Repeated issuance of the same source returns the existing immutable invoice only when its requested type/buyer match. SDK or validation failure rolls back local number allocation. Booked line totals, partial-credit tax allocations and original-document links are preserved rather than recalculated to fit validation.
- SDK signing and all local schema/business/QR/signature/PIH checks must pass before an invoice is stored. An independent inspection verifies immutable parties, allocated amounts, stamp, certificate and QR binding.
- A dispatch attempt commits **before** network I/O. A timeout, worker death, malformed response, or missing receipt is `unconfirmed`. Neither the scheduled job nor the submit button blindly retries it. Do not reissue to obtain a new number or replay the payment.
- Review the authority portal/evidence first. The owner can explicitly reconcile the exact existing XML/UUID/hash after at least five minutes, up to five total attempts. This is an explicit same-document resubmission, not an authority status-query API. Conflicting responses remain unconfirmed. A duplicate response alone is not proof of acceptance. Escalate unresolved or rejected documents to an authorized fiscal operator; no automatic correction/cancellation is invented.
- Authentication failure records a receipt and pauses that credential version. Fix/renew credentials before explicit resumption. Rejection is not accepted, and warnings remain separate counts. No provider response body or credential is exposed in merchant status.
- Simplified issued artifacts are available after local signing, with reporting state tracked separately. Standard invoice/credit documents are withheld until a cleared XML is retained and its invoice hash/accounting binding checks pass. The printable copy is HTML with embedded QR, not a PDF or a second legal invoice.
- Owner archives and customer-owned order downloads remain readable when issuer/submission is disabled or the SDK is removed. The installation ID and database remain necessary. Routes enforce authenticated customer/order ownership, immutable invoice references, private/no-store responses and safe attachment types. A customer cannot list or download another customer's documents. Guests currently have no separate invoice-access flow.

## Verification

Normal regression (build first):

```sh
pnpm --filter @bubbles/backend build
node --test tests/saudi-unsigned-document.test.cjs tests/saudi-xml-signature.test.cjs tests/zatca-simulation-client.test.cjs tests/zatca-simulation-identity.test.cjs tests/zatca-simulation-enrollment.test.mjs tests/zatca-simulation-outbox.test.mjs tests/fiscal-sandbox.test.mjs
pnpm --filter @bubbles/backend typecheck
pnpm --filter @bubbles/dashboard typecheck
pnpm --filter @bubbles/storefront typecheck
node scripts/test-turkish-dashboard-browser.mjs
```

Opt-in integration requires the SDK and compatible Java; without SDK configuration the vendor integration is explicitly skipped, not counted as authority acceptance:

```sh
SAUDI_TEST_SDK_HOME=/absolute/path/to/sdk \
SAUDI_TEST_SDK_VERSION=232-R3.1.8 \
SAUDI_TEST_SDK_SHA256=verified_64_character_jar_digest \
SAUDI_TEST_JAVA=/absolute/path/to/java11/bin/java \
node --test tests/saudi-production-issuer.test.mjs
```

The test creates an isolated embedded PostgreSQL database, synthetic EC CA/CSR-bound production-profile leaf, exercises the actual vendor signer and validators, and injects **synthetic authority HTTP only**. It covers immutable controls/chain/dispatch, unknown hold/exact reconciliation, standard clearance withholding, full and partial credit linkage, Arabic text, fractional allocation, printable escaping, owner isolation and archives while disabled. Merchant browser tests exercise EN/AR/TR UI with a synthetic admin adapter, not a deployed authority connection.

Reproduction reference used locally: mirror `https://github.com/bahaaabed/Zatca-SDK` commit `7e32e74fb7ecbe15930c947a8e245ccabfb4845e`, SDK `232-R3.1.8`, JAR SHA256 `126207461f1a3fe1e0b09d9001a30ea9e98fd22fe7bcb0a0e2ff6eef15f2fcdb`. The mirror is not an endorsed production distribution and is not bundled. Obtain/verify the current official vendor release independently. Local runtime was `jdk4py==11.0.13.1` solely for test reproducibility; use a maintained compatible Java runtime in deployment. Re-run this integration and authority acceptance after SDK/rule/runtime updates.

### Recorded local checks

- Backend build and backend/dashboard/storefront typechecks: passed.
- Existing fiscal/simulation/native-source regression: 33 tests passed, no skips.
- Opt-in vendor SDK + PostgreSQL production integration: 2 tests passed, no skips (including authentication-failure pause and disabled-issuer archive access).
- Full dashboard browser fixture: passed, including production fiscal EN/AR/TR configured/disabled/unavailable/malformed-state rendering, standard-artifact withholding and password-confirmed CSR setup.
- Real production authority, actual merchant PCSID, deployment/container execution and current official SDK acceptance: **not performed**.
