# Simulation signing identity preparation

## Implemented

The native fiscal module now exposes internal `reserveSimulationIdentity`,
`readSimulationIdentity` and `retireSimulationIdentity` methods. These prepare
and persist a simulation-only identity and public PKCS#10 certificate request.
Identity preparation makes no authority enrollment call and provides no public onboarding route, invoice signer,
production credential or checkout activation in these methods.

- Node's standard crypto implementation generates an EC secp256k1 key and signs
  the CSR with ECDSA/SHA-256. ASN.1 encoding uses pinned Peculiar/asn1js libraries;
  no shell, OpenSSL config interpolation or custom crypto primitive is used in
  application code. OpenSSL is used only as an independent test tool.
- The CSR includes Saudi country, legal organization, unit and device name plus
  directory SAN device serial, VAT number, supported invoice types, registered
  address and business category. The simulation template is
  `PREZATCA-Code-Signing` as a PrintableString. Values are structurally validated;
  neither this validation nor a self-verified CSR establishes legal eligibility.
- Identity input has strict allowed fields, bounded UTF-8 values, no controls,
  explicit supported invoice-type codes and a structured device serial. Group
  VAT identifiers require a ten-digit organizational unit rather than guessed text.
- Private keys are sealed with AES-256-GCM using the existing validated installation
  vault keyring. No additional configuration secret is introduced. Authenticated
  context separates fiscal/simulation purpose, installation, immutable `zic_`
  version and field from payment envelopes. Envelope fields and encoding are bounded.
- `Migration20261210050030` adds a dedicated table. Installation/command idempotency
  and a transaction advisory lock prevent concurrent retries from changing keys.
  Changed input is refused; explicit new commands create distinct versions. There
  is a bounded limit of 100 historical versions per installation.
- Native service returns public identity/CSR/version only, never a raw or sealed
  private key. It returns `identity_state: prepared` and `submission_ready: false`, not enrollment
  readiness. Read enrollment status separately through `readSimulationEnrollment`. Reads
  decrypt internally and verify public-key equality, CSR fields and signature.
- Public identity history is immutable. Explicit retirement removes private-key
  ciphertext from the primary row while preserving public audit information. It
  is irreversible and cannot be used to restore or silently regenerate a key.
  It does not revoke a certificate with the authority or erase backups/copies.

The low-level key-generation/vault helpers are internal privileged code. Do not
expose their return values through generic serialization, logs, admin CRUD or
customer APIs. Private key objects are not guaranteed to be erased immediately
from managed process memory. Secure process access, vault-key provisioning,
backup encryption/access controls and retention are still operational requirements.
Keep old encryption keys until dependent identities have been retired or supported
rewrapping is implemented; rotating the active key does not re-encrypt old rows.
Database superusers can bypass guards. A compromised application plus its vault
key can decrypt active identities; at-rest encryption is not an HSM boundary.

## Certificate helper boundary

`checkZatcaSimulationCertificate` validates bounded canonical DER base64, validity,
non-CA status, secp256k1 and possession of the matching private key. It explicitly
returns `issuer_trust_verified: false` and `merchant_identity_verified: false`.
A self-signed fixture can pass those local checks: this must NOT be used as
onboarding acceptance, trust-chain proof, VAT proof or submission authorization.
The separate enrollment service now stores encrypted simulation credentials with
local binding only; trust/activation are not implemented by this helper. See
`ZATCA-SIMULATION-ENROLLMENT.md`.

## Verification commands

```sh
pnpm test:zatca-simulation-identity
CHECKOUT_FISCAL_SANDBOX_ONLY=true node scripts/test-checkout-native-schema.mjs
```

Tests use newly generated synthetic keys and disposable local PostgreSQL. OpenSSL
checks CSR signature interoperability. Tests cover exact subject/SAN/template
fields, Unicode/config-metacharacter values, input refusal, key/field/version/
installation binding, envelope tampering, wrong encryption keys, certificate
binding/expiry, concurrent identity reservation, database restart, history guards
and irreversible key retirement. The synthetic certificate test temporarily writes
its generated key in a private temporary directory with mode 0600 and always removes
it; application identity generation writes no plaintext key files.

## Still required for Milestone 1

Simulation OTP/CSID dispatch and encrypted retention are now implemented separately
with durable no-replay intent; see `ZATCA-SIMULATION-ENROLLMENT.md`. Still required:
complete merchant-facing onboarding, authority certificate/merchant trust validation, standards-correct
XML signing/canonicalization, Phase 2 QR, authority chain, trusted paid-order/refund
integration, submission/reconciliation and Saudi business-rule coverage. This
identity implementation does not close those items or the whole milestone.

Reference for CSR field/template cross-check (secondary implementation, not legal
or authority acceptance): `SallaApp/ZATCA` `src/GenerateCSR.php` and
`src/Models/CSRRequest.php`. The implementation uses standard ASN.1 schemas and
Node cryptography rather than copying shell/config-generation code.

Local verification: backend build passed; combined identity, document, fiscal and
simulation client/outbox tests passed **19/19**, including actual PostgreSQL
concurrency/restart checks. The actual native module migration/service/ORM fixture
also passed with public identity reservation/read/retirement. No external
enrollment/provider/authority call occurred. The full consolidated suite was not
rerun for this slice; these results do not close Milestone 1.
