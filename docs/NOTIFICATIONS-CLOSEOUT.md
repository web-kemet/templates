# Transactional notifications — local slice closeout

**Disposition: local implementation/synthetic acceptance closed for the existing supported operations; move on to the next development slice. Not deployment or production approval. Whole-project delivery status: [current checklist](CURRENT-CHECKLIST.md).** No live provider requests, user-database migrations, account changes, credentials or DNS actions were performed. Earlier checkpoint notes are historical; use this coverage matrix as the current scope.

## Coverage matrix

| Existing operation | Email path | Local acceptance | Deliberate boundary |
| --- | --- | --- | --- |
| Merchant recovery / verification | Encrypted expiring queue; selected Medusa provider class directly | Provider, transport, security and queue synthetic tests | No confidential token content in ordinary native notification persistence; real recovery delivery/authenticated deployment acceptance still required |
| Admission-accounted original payment | Frozen quote/hash and committed paid-accounting fact | PostgreSQL concurrency/uncertainty tests and actual native admission/notification registry | Not a tax invoice, shipping confirmation or browser-success signal |
| Normal native Stripe/Moyasar/iyzico captured payment | Fully committed native capture/order accounting | Actual native checkout/capture workflows, authorization-only no-send and concurrent/replay tests | No automatic claim about every wallet/account configuration or crypto path |
| Existing merchant full-order mark-as-sent | Committed immutable manual-dispatch/fulfillment snapshot | Actual guarded native stock/shipment rollback and commit acceptance | This operation currently exists only for admission-accounted orders; not a new native-card fulfillment operation, carrier service, delivery event or tracking integration |
| Guarded full monetary refund | Confirmed remote refund plus committed matching local accounting effect | Stripe/Moyasar/iyzico native merchant fixtures | Not pending/unknown refunds, partial refunds, chargebacks, crypto refunds or arbitrary admin mutations |
| Guarded paid-order cancellation with full refund | Same confirmed effect, one combined cancellation/refund notice | Native cancellation/reservation release plus notification fixtures | Not unpaid cancellation; do not invent a monetary refund for an unsupported operation |

Brevo is the default; SendGrid is an installation-selected alternative using the official Medusa adapter. Neither receives automatic failover traffic. Confidential messages use the same provider classes without ordinary content persistence. Order messages use the public Medusa notification module and a permanent outer journal. No staff/roles, multiple shipping points, custom wallets, bot/channel integrations or new payment/stock operations were introduced.

## Final local gaps addressed

- `pnpm test:order-email` now includes **all 21 focused tests**, including native-card and refund consumers; earlier scripts omitted these additions.
- `pnpm test:notifications` builds once, runs those tests, then runs the full disposable actual-Medusa schema/provider suite against that stable build. Do not rebuild the backend concurrently.
- Read-only merchant status merges the latest 20 records across enabled receipt kinds, deterministically sorts ties, and exposes only order/kind/state/timestamps. Cross-kind projection, ordering and limit have PostgreSQL coverage. Dashboard wording reports disabled native-card, shipment and refund notice gates instead of implying they are active.
- Current README/status/roadmap/provider documents point here rather than leaving native-card receipts marked as the next unfinished email task.

Admission materialization deliberately uses `no_notification=true` to suppress default native notifications while the guarded custom receipt path consumes its explicit paid fact. That internal marker must not disable these admission receipts. Normal native-card receipts and guarded native refund notices separately honor their original order's suppression marker.

## Safety contract

Order delivery flags default off. Native-card, shipment and refund notices each require a separate explicit canonical UTC cutoff, in addition to the staged order-email gates. Production Compose forces all order-notice flags false. Credentials alone never activate email. Current default polling claims one eligible source per minute per job; assess staging throughput before any production scale claim.

A unique immutable journal commits `unknown` **before** calling Medusa/provider delivery. Only success from the selected real provider followed by a local acknowledgment becomes `accepted`. Unknown is terminal, including a crash before transmission, provider-response loss, native persistence failure and local acknowledgment loss. Invalid sources become unsent `review`. No automatic resend/failover or manual retry button is provided. Keep application and native notification history together; do not clear either to force another send.

Provider acceptance is not inbox delivery. A later refund or status change cannot retract an already claimed message. These templates describe the recorded event, not a live status guarantee. Refund notices do not promise bank settlement. No public order links, tracking URLs, tax invoices or secrets are invented. Native notification recipient/sender/provider/resource history is personal data and requires retention/access/backup controls.

## One deferred test-deployment checklist — no action requested now

Perform immediately before the approved test deployment, not during further local development:

1. Privately provision the chosen provider's backend-only key and approved sender. Review provider eligibility, region/account limits and terms. Never send secrets in chat or add them to Git.
2. Review actual domain DNS and existing mail routing. Apply only provider-issued verification records; preserve MX, inbound routing and existing SPF/DKIM/DMARC intent. Review account tracking, retention and unsubscribe behavior appropriate to transactional mail.
3. Take a backup; apply additive migrations through the normal upgrade procedure, without reseeding. Keep durable journals and native notification history. Validate migration/worker startup and clean disabled defaults on the deployment database.
4. Configure trusted HTTPS origins/session protections and the existing auth-mail prerequisites. Configure the installation store name, selected sender, staging payment gates and fresh, deliberate cutoffs per notice kind. Restart backend/workers after config changes. Enabling one notice kind must not activate another.
5. Use only approved provider sandboxes/test modes and controlled recipients. Exercise EN/AR recovery, original payment, existing mark-as-sent, full refund and cancellation. Check authenticated merchant status on desktop/mobile/RTL, real inbox HTML/plain-text where supported, spam placement, timestamps and absence of sensitive logs. SendGrid's pinned adapter does not promise a generated plain-text alternative.
6. Verify provider dashboard evidence, quota/rate behavior, rejection/bounce/suppression handling and operational alerts. The current slice uses provider-side delivery evidence; it does not implement inbound delivery/bounce webhooks or claim inbox-state tracking. Do not retry native failed notifications outside the journal policy.
7. Test restart, deliberate provider change, and backup/restore operations without replaying retained histories. A backup predating possible sends requires provider review and fresh cutoffs before workers restart. Disable flags to stop new claims; already committed in-flight claims may still send. Disabling is not a retraction mechanism.
8. Record results and explicit staging approval. Production launch remains a separate decision; no current flag or synthetic fixture grants it.

Remaining external acceptance is centralized here, not a reason to keep reopening local email groundwork. Supporting new order/payment operations must first add trustworthy committed facts and their own operation acceptance before expanding notification coverage.

## Evidence

Final local run: `pnpm test:notifications` passed (21 focused tests plus full disposable native schema/provider suite); workspace typecheck and dashboard production build passed. Backend build is part of the consolidated command. Fixtures cover selected-provider switching, no fallback, disabled no-I/O, strict gates/cutoffs, bilingual escaping, unauthorized status access, paid-vs-authorization eligibility, pending/rolled-back no-send, concurrency/replay, future cutoff, source-hash rejection, immutable journals, provider-response loss and local acknowledgment loss. All HTTP/provider activity was synthetic.

Detailed implementation notes: [providers](NOTIFICATION-PROVIDERS.md), [merchant auth email](MERCHANT-AUTH-EMAIL.md), [admission receipt](ORDER-NOTIFICATIONS.md), [native-card receipt](NATIVE-CARD-RECEIPTS.md), [manual shipment](SHIPMENT-NOTIFICATIONS.md), [refund/cancellation](REFUND-CANCELLATION-NOTICES.md).
