# Merchant payment credential lifecycle

The existing gateway setup page now separates **saved credentials** from the
credential version actually selected for new checkout sessions. The controls are
available in English, Arabic and Turkish for the installed **test checkout** path.
This change does not enable production/live-money admission.

## Merchant workflow

1. Save replacement credentials in the existing gateway editor. Saving does not
   silently switch accounts or change the current checkout credential version.
2. The page shows the selected provider and credential revision, whether the latest
   saved credentials are in use, and when a saved replacement is waiting.
3. Check the saved account. A fresh successful account read is required before using
   the replacement; it is not proof of payment, webhook or production readiness.
4. Explicitly choose **Use replacement credentials for new checkouts**, with fresh
   password/MFA and checkout-change consent. This atomically advances the selected
   version and revision and records a distinct immutable `rotated` history event.
5. **Pause new checkouts** prevents new payment-session admission without changing
   already-persisted session/account bindings. To resume, check the saved credentials
   if needed and enable the gateway. A disabled credential draft is not itself a
   checkout pause, and the page now says so explicitly.

Existing payments, returns/callbacks and refunds continue resolving credentials from
their original immutable session pins, never the newly selected account. Rotation
neither revokes provider keys nor erases old encrypted versions. Merchants must not
revoke old provider keys while payments or refunds still require that account.
Operator vault key retention is still required; rotation cannot reconstruct a lost
master key or revoke an authority/provider-side key on the merchant's behalf.

## Concurrency and recovery

- Rotation is allowed only for the currently enabled gateway, with a different saved
  credential version, the expected selection/draft revisions and a fresh accepted
  read of that version. Stale, unverified, same-version and cross-gateway rotation
  attempts are rejected.
- `enable` cannot silently rotate an already enabled gateway to a different version.
  Reaffirming an unchanged version remains compatible with existing callers.
- Rotation and session reservation serialize on the same selected-account row lock.
  Existing pins remain immutable and new reservations use one committed version.
- A failed or lost dashboard response clears secrets and locks further writes until
  the merchant reloads saved status. Neither the action nor the UI retries the write.
- The UI distinguishes paused state from an active provider rather than relying on a
  success message, and it hides stale success feedback while a new command is pending.
- Native owner Bearer checks, password/native MFA, origin/body bounds and shared
  database-backed stepup attempt throttling remain unchanged. The page displays
  a cooldown and disables protected controls until it ends; the server also returns
  the remaining shared stepup wait on reload. Protected changes must be spaced by
  the existing one-minute throttle. Without JavaScript, reload status after waiting.

## Installation

Apply normal gateway-settings migration `Migration20261229000100` before using
rotation. It expands only audit vocabulary, not checkout/session environment guards.
Downgrade is refused when rotation history exists. There is no database reset,
credential rewrite, provider request or deployment action in this migration.

The native integration fixture exercises save/check/rotate and old/new account
separation for Stripe, Moyasar and iyzico using synthetic transport. Existing native
order, refund and payment recovery fixtures remain part of the same integration
command. The actual dashboard production-browser fixture covers the localized
controls, uncertainty locks, status reload, secret clearing and accessibility.

Production live checkout admission, real provider acceptance and deployment remain
separate work. Saved live drafts/account reads must not be described as activated
live accounts.

## Verification for this slice

Backend build and dashboard typecheck passed. The complete payment command passed
its 161 tests and full native integration, including the new three-gateway rotation
journeys alongside the existing native order/refund/recovery workflows. The final
focused set passed 38 checks. The full dashboard production-browser fixture passed
with the new EN/AR/TR payment lifecycle journey, cooldown handling and uncertain-
write recovery, while retaining the Saudi onboarding and other merchant journeys.
All provider transports in these runs were synthetic. The consolidated release suite
was not rerun in this slice; no deployment or live/provider acceptance is claimed.
