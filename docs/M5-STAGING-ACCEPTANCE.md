# M5 bounded development closure → staging acceptance

> Scope correction: overall M5 is **reopened/incomplete**. Merchant self-service
> activation and enforceable native/background checkout integrity remain engineering
> deliverables. See [completion architecture](M5-MERCHANT-ACTIVATION-ARCHITECTURE.md).
> Earlier bounded closure describes only the previously committed subset.

Status: **overall M5 reopened/incomplete; engineering precedes staging**.
This is the single acceptance handoff for this slice. Nothing here authorizes changing
source gates. Both gates remain false; NOWPayments is unregistered. All thirteen ledger
migrations remain unapplied. The standalone ZIP remains the older M4 deliverable.

## Source scope completed

- Existing gated invoice/IPN/reconciliation/provider/storefront/completion/diagnostics
  and native price refresh, Store/admin/secondary-resource admission boundaries.
- Cooperative internal cart-write entry point with shared Redis/DB admission, scoped
  active ownership, abort checks, no reentrancy and frozen-cart rejection. Demo seed
  and account scripts reject production or configured payment-processing environments.
- Disabled staff maintenance endpoint: audited assessment; narrow finished-order
  barrier release with revision/CAS; explicit-policy bounded barrier-only retention.
- Single payment module descriptor preserves Stripe and conditionally declares NOW's
  ledger/locking dependencies. No environment alone can register NOW in this release.
- Deferred pure/mock fixtures in `tests/checkout-closure.test.cjs`; audit table migration
  with update/delete/truncate rejection and rollback refusal when evidence exists.

## Hard boundary — not universal fencing

The helper protects only code that opts in and awaits all effects. It does not interpose
on Medusa's service container, native workflows, third-party plugins or detached tasks.
The first-party scheduled reconciler writes gateway evidence, not native carts/orders;
its existing ledger locking is separate. `verify-seed` is read-only. No first-party
cart-mutating scheduled job was found to wrap. Every future internal cart writer must
use `withInternalCartWrite` and assert admission immediately before mutation; await all
work, obey the abort signal and never wrap cross-cart/global writes as one cart.

Catalog, inventory, configuration, pricing/tax/shipping hooks and native/plugin/background
writers remain a **release blocker**, not a solved transactional guarantee or something
builds can prove. Before enabling, deployment engineering must either route every relevant
writer through reviewed admission or disable/quiesce it for the entire payment window,
then demonstrate that in concurrency acceptance. If this cannot be demonstrated, keep
NOW disabled and return a concrete failing path for a follow-up implementation slice.
No live merchant-order recovery, refund, fulfillment or retry policy is implied.

## One staging acceptance sequence (all pending)

Record software revision, operator, evidence locations and pass/fail for every item.
Use isolated merchant-owned staging resources, not production/customer data. No secrets
in tickets/chat. Use [deployment guide](DEPLOYMENT.md) and
[recovery runbook](CHECKOUT-RECOVERY-RUNBOOK.md).

- [ ] Qualified provider/legal/network/settlement approval; Türkiye remains blocked.
      Approve fee, amount, partial/late/multiple-payment and outstanding-invoice policies.
- [ ] Provision independent DB/Redis/domains/secrets; real S3/CDN and transactional mail;
      HTTPS callback allowlists, secret redaction/rotation and authenticated admin access.
- [ ] Verify restorable backup, stopped writers, thirteen migration upgrade constraints,
      audit immutability and downgrade refusal; rehearse clean provisioning separately.
      Never run a destructive demo seed against merchant data.
- [ ] Review explicit module imports and prove payment provider resolves the *same*
      ledger/Redis locking services across replicas; absence/mismatch fails closed.
- [ ] Build then run deferred payment/admission/config/maintenance fixtures; add real
      PostgreSQL integration coverage for audit rollback, retained history, deleted rows,
      unique lanes, stale revisions and concurrent retention/release/checkout attempts.
      Do not treat authored fixtures or typechecks as passed tests.
- [ ] Exercise every writer in CHECKOUT-WRITER-AUDIT.md, native graph/auth ordering,
      nested/cross-order identities and caller context. Account for all global writers.
- [ ] Exercise repricing/tax/shipping/promotion changes, stale revisions, frozen invoices,
      native completion/link/stock/compensation behavior and finished-result replay.
- [ ] Kill workers/Redis/DB connections around reservation, native dispatch and commit;
      test lease expiry/disconnects/detached effects. Prove no double dispatch or unsafe
      unlock. Ambiguous evidence stays blocked; age alone never permits takeover.
- [ ] With writers quiesced, rehearse assessment + recorded-success-only barrier release,
      stale revision rejection and atomic audit. Prove checkout stays frozen and no
      payment/workflow mutation occurs. Unfinished/active/partial/deleted cases reject.
- [ ] Approve retention period; preview/apply <=100 finished unoccupied barriers, stale
      plan rejection, audit failure rollback and preservation of all financial/audit rows.
- [ ] Provider API/IPN signatures/fresh settlement/idempotency and sandbox purchase;
      account/domain isolation, guest cookie ownership, bridge parity, replay/rate limits.
- [ ] Populated Arabic/English RTL/mobile payment/error/order UI; preserve approved demo;
      second-brand install, upgrade preservation, S3/CDN/mail/HTTPS and restore evidence.
- [ ] Review all evidence and residual risks; only a separately approved activation patch
      may open source gates. Failure leaves provider unregistered. M6–M9 remain future work.

## Development checks actually completed

Workspace `pnpm typecheck` and backend `pnpm --filter @bubbles/backend build` passed.
Pure/mock and live server tests were **not run**, per deployment deferral. No migrations
applied, provider requests, payment activation, credentials, deployment, reseed or ZIP
refresh were performed. Docker/runtime acceptance is outstanding.


Owner-only encrypted connection drafts now have a [separate source checkpoint](PAYMENT-CONNECTION-DRAFT.md),
not completed merchant activation. Migration inventory: 13 payment-ledger + 2 merchantSecurity
+ 1 gatewaySettings unapplied. No staging/user credentials requested for ongoing development.
