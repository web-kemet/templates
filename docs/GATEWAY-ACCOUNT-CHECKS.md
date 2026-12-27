# Saved gateway account checks

Merchant payment setup now exposes an authenticated **Check saved account** control
for saved live Stripe, Moyasar and iyzico credentials, in English, Arabic and Turkish.
The existing test-checkout selection workflow is unchanged.

This closes the missing live-account read-check control, **not** live checkout
admission. A successful account read cannot establish webhook delivery, matching
publishable keys, settlement eligibility, refund acceptance or authority compliance.
Every response explicitly retains `scope=account_read_only` and
`activation_allowed=false`. No live payment path or deployment was enabled.

## Operation

- Save the desired gateway/environment credentials using the existing encrypted
  credential settings. Select the **Live** tab to check a live account.
- With the installer-owned `GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED=true`, confirm
  the account-read operation using the current password and fresh MFA code if enabled.
  The existing owner-only gateway-settings boundary and persistent step-up budget apply.
- The backend reads the stored version: credentials are not resubmitted by the form.
- Stripe uses GET `/v1/balance`, requiring an exact matching `livemode` value.
  Moyasar uses GET `/v1/payments?per=1` with a mode-matching saved secret key.
  iyzico uses its non-payment BIN-check endpoint at the explicit sandbox or live
  API origin, validating the echoed random conversation ID and BIN.
- Requests have a ten-second timeout, 64 KiB response limit, no redirects/retries,
  fixed provider origins, and no serialized provider response bodies.
- Access evidence is bound to installation, gateway, environment and immutable
  credential version. A rotation/disable during a request prevents stale evidence
  from being committed. A new version starts unchecked; evidence expires after
  fifteen minutes for the merchant status projection.
- Passwords/MFA codes clear after every attempt. An uncertain response locks the
  form until a reload reads persisted state; there is no automatic repeat request.

The additive gateway-settings migration `Migration20261227000100` permits live
**verification records only**. The selection and session tables retain their
`environment='test'` constraints. Live account evidence cannot satisfy their foreign
keys or activate checkout. Verification history retains its existing immutable
update/delete/truncate protections. Downgrade refuses while live evidence exists.

Local tests cover all gateway/mode probes, actual PostgreSQL migration/evidence,
mode/version isolation, rotation races, disabled settings, account-read-only UI in
EN/AR/TR, private native authenticated reads and disabled-probe refusal. Provider
transports are synthetic. Actual provider account acceptance is still unperformed.
