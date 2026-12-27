# Current-schema payment regression and bridge validation

## Obsolete test fixture corrected

The repository-only payment-connection test assumed exactly 26 ledger migrations.
The current chain has grown and some migrations require real native commerce tables.
Its final regression also supplied a fabricated cart instead of the native
cart/payment graph now required by admission guards. Bumping a count, skipping
migrations or inventing placeholder native tables would not fix that contract.

The versioned-settlement/admission coverage now lives in the existing
`native-admission-integration.cjs` fixture. It uses the full migrated native schema,
real native cart/payment rows, immutable invoice pins and the real vault/ledger
services. The original `locked-settlement-read.cjs` negative/lock/expiry probe is
reused without removing its assertions. Additional native checks cover:

- caller API-key/transport overrides cannot replace the saved account;
- missing vault keys refuse before any provider request;
- configured/disabled/unapproved-draining states refuse before any provider request;
- a committed connection change during GET is refused, without holding network locks;
- a credential reassignment without a revision increment during GET is also refused;
- cloned evidence, context tampering, stale/future evidence and concurrent binding
  writers remain refused under the existing lock/provenance checks;
- immutable journal update/delete/truncate and unsafe downgrade remain refused;
- existing native quote tampering, caller rollback, duplicate/concurrent admission,
  worker recovery, native materialization/accounting and authorized draining coverage
  remain in the same fixture.

`pnpm test:payment-connection` now runs both the repository tests and the real native
fixture after building. The consolidated release command also includes the
repository-only PostgreSQL tests as an explicit step before its existing native
schema step. The repository test is no longer silently absent from that command.

## Runtime bridge validation

The merchant checkout runtime previously accepted arbitrary strings of at least 32
characters and normalized trusted-origin aliases even though the installer required
stronger configuration. It now requires a bounded ASCII capability independent of
authentication/session/abuse keys and the vault master keys. Production additionally
requires at least 43 characters, varied characters and no known placeholder markers.
The trusted storefront origin must match its exact canonical HTTPS origin.

Request-time checkout bridge authentication also fails closed for invalid/reused
capabilities, even outside ordinary startup. No secret values are included in
configuration errors. Installer-generated random keys and exact origins remain the
supported setup; merchants do not supply these internal capabilities.

Local execution uses synthetic keys, disposable PostgreSQL/native tables and mocked
provider transport only. This fixes a broken regression and closes configuration
validation gaps. It does not implement or authorize live payment admission, complete
Saudi fiscal issuance, perform real provider acceptance, or approve deployment.

## Verification for this change

- Backend build: passed.
- Focused bridge/merchant activation/repository PostgreSQL checks: 25 passed.
- Complete `pnpm test:payment-connection`: 161 tests passed; the subsequent
  full native-schema integration command also exited successfully, including the
  migrated settlement checks above.
- Consolidated run `.local/acceptance-f4b10769-55f6-4f2c-8bbe-245d838c0926/report.json`:
  not an overall pass. All other steps passed, but import-browser failed after
  its Next dev process received SIGKILL. The child log reports possible memory
  exhaustion; the exact kill source was not established.
- A separate unchanged import-browser rerun exited successfully, including the
  commerce page, authenticated CSV download, no-JavaScript and accessibility
  assertions. This is separate evidence, not a rewrite of the failed consolidated
  report. A new clean consolidated run remains required.

No live provider, authority, deployment or staging requests were performed.
