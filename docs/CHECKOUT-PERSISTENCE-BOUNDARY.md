# Native checkout persistence boundary — isolated integrated proof, activation closed

Status: engineering spike in progress; M5 incomplete and both payment gates closed.
Source now includes explicit native guard installers and an internal coordinator. They are
installed/exercised only in disposable test databases, not the merchant/demo runtime.
Later sections supersede the historical spike findings below.

## Installed source findings

Inspected installed Medusa 2.23.2 cart/payment models, order-cart link definition,
`cart/workflows/complete-cart`, `compensate-payment-if-needed`, and workflow-export helper.
These are source observations, not evidence that a deployment's schema/runtime matches.

1. Cart totals are computed fields, not one authoritative `cart.total` DB column. Item
   `unit_price`/`raw_unit_price`, tax and adjustment rows, shipping methods and credit lines
   jointly determine financial evidence. Protecting only the cart row misses direct writes.
2. Child ownership paths: item -> cart; item adjustment/tax -> item -> cart; shipping method
   -> cart; shipping adjustment/tax -> method -> cart; credit_line -> cart. Address ownership
   is reversed: cart holds billing/shipping address IDs. A trigger on address must find
   every referencing frozen cart, not assume the address has a cart_id column.
3. Collection/session ownership crosses `cart_payment_collection`, `payment_collection`,
   `payment_session` and `payment`. Graph aliases do not establish physical FKs or uniqueness;
   installed schema must be inspected before generating cross-module enforcement.
4. Native complete-cart queries cart and existing link, registers compensation, runs validate,
   creates an order, then performs linking/cart completion/inventory reservations/promotion
   usage/events before late payment authorization. It subsequently records transactions and
   runs the orderCreated hook. These are distributed steps, NOT one DB transaction. Comments
   in our adapter were corrected so they no longer imply authorization precedes all effects.
5. The captured-payment compensation can invoke refund-and-recreate-session when no matching
   order link is found. Our NOW adapter rejects automatic refunds/replacement. Therefore the
   native workflow is NOT accepted as a safe external-settlement coordinator simply because
   its happy path returns an order. Failure/compensation needs a dedicated reviewed boundary.
6. Native workflow definition stores executions, is `idempotent: false`, and retains them for
   three days. Helper accepts transaction identity through `run({context:{transactionId}})`.
   Workflow storage expiry is NOT evidence that no order/payment/stock effects remain.

## Concrete source change in this checkpoint

New completion reservations store a cart-specific `workflow_id` BEFORE dispatch and pass
that exact ID to native run context. A mismatching returned transaction ID fails closed.
This is reconciliation linkage, NOT automatic retry/resume or exactly-once execution.
Existing ambiguous records keep null workflow identity; no guessed historical backfill.

Additive payment-ledger migration adds workflow identity, all-history uniqueness and
identity/delete/truncate protection. New reservations require a correctly shaped workflow
identity; cart/session/workflow identities cannot be rebound. Down refuses recorded workflow
identity evidence. Old/new writers must not overlap during migration. Existing state/order
transitions are not newly certified by this limited trigger. DB owners can bypass triggers.
**Thirteen payment-ledger migrations remain unapplied**, plus two merchantSecurity migrations.

## Executable deployment-schema observation

After migration review, an operator can explicitly run:

```sh
pnpm --filter @bubbles/backend audit:checkout-persistence
```

This command has NOT been run against a DB. It boots Medusa and uses an explicit read-only
transaction, catalog queries and five-second statement timeout. It does not scan merchant
rows, create links, call provider APIs or install enforcement. Use an isolated/stopped-worker
inspection deployment with payment/email processing disabled: application boot can otherwise
start unrelated workers. Schema inspected is PostgreSQL `current_schema()` only; split/custom
schemas report missing expectations rather than silently assuming a default.

Report distinguishes expected columns from valid immediate unpredicated single-column
uniqueness. A composite/soft-delete-partial/invalid/expression index cannot prove one order
per cart across history. Even a perfect schema report always returns activation_allowed=false:
it does not inspect row consistency, trigger logic, privileges, native compensation or races.
A zero command exit means schema column compatibility only, never payment acceptance.

## Remaining implementation/proof boundary

- Database guard for all ownership paths, INSERT/UPDATE/DELETE/reassignment/soft-delete and
  cascades, with enforced coordinator capabilities rather than caller metadata flags.
- Immutable accepted financial quote consumed by order creation; global catalog/tax/config
  changes must not silently reprice a payable invoice. Native hooks cannot solve this alone.
- Order identity reservation BEFORE distributed order side effects, including native/internal
  paths. A unique link inserted AFTER order creation is not sufficient duplicate-order proof.
- Inventory reservation/late-payment exception policy and coordinator failure handling that
  never automatically refunds or recreates an external payment obligation.
- Immutable/versioned merchant settings and secure setup/enable/disable/draining UI.
- Isolated PostgreSQL/Redis/provider-simulator crash/race/full-journey demonstration, followed
  separately by approved real provider acceptance. No credential or staging request needed now.

New pure contract tests cover ID derivation and conservative schema/index classification;
those are not DB trigger, native workflow, concurrency or full-journey tests.


## Checks actually executed in this checkpoint

- Workspace typecheck: passed.
- Backend production build: passed.
- `node --test tests/checkout-persistence-contract.test.cjs`: **4/4 passed**, isolated
  pure functions only. No database, Redis, native workflow or network was exercised.
- New migration generated, NOT applied; catalog audit command not run. No provider
  simulator/full journey or database race/trigger test passed by implication.

The manifest covers the listed financial/cart/payment ownership observations only; it is
not a complete inventory/order/promotion/event table enforcement map. Broader mapping and
native compensation/coordinator implementation remain open engineering work.

## Exact fiat amount boundary follow-up

Handoff/replay/session creation/completion checks no longer use `Number(a) === Number(b)`
to establish amount identity. They compare exact integer minor units for the configured
currency precision, reject excess precision rather than round, require positive matching
amounts/currencies, and retain the existing provider safe-integer minor-unit ceiling.
This covers two-decimal currencies and three-decimal JOD/BHD/OMR. Currency precision is
not provider/market eligibility. No floating tolerance or currency conversion was added.

When upstream values already arrived as JavaScript numbers, lost original digits cannot
be reconstructed; the helper checks their shortest decimal representation and can reject
rather than invent precision. This is not yet immutable quote storage/consumption or a
native workflow fence. Source-gated paths and native/provider runtime semantics remain
unaccepted. No migration or activation was introduced by this amount-check follow-up.

Workspace typecheck/backend build passed. **7/7 isolated pure tests passed** across amount
boundaries (3 new) and persistence contract/workflow identity (4 rerun). No database,
Redis, native workflow or provider request was involved; full journey/race tests pending.


## Disposable native-schema execution checkpoint

`pnpm test:checkout-native-schema` now builds backend source, creates a fresh embedded
PostgreSQL cluster and scratch Medusa project, then runs pinned Medusa 2.23.2's real
migration/link synchronization and the 13 custom paymentLedger migrations **only there**.
It does not use the application backend config, existing `.env`, existing `DATABASE_URL`,
Redis, seed/demo accounts, provider adapters, merchant credentials or provider APIs.
It passes a minimal explicit environment, disables telemetry, uses loopback/random port,
and stops/removes the scratch project/cluster on completion. No custom merchantSecurity
or gatewaySettings module is registered in this spike. Existing databases are unchanged.

The catalog reader was extracted into `lib/checkout-persistence/observe.ts` so this spike
and the existing operator audit use the same read-only catalog query. The **observer** is
read-only; the **isolated spike as a whole is not**: it installs scratch schema and attempts
synthetic native-link writes inside a rolled-back transaction. Do not describe this as a
read-only command against an existing deployment. Its CLI target cannot be provided by
an environment variable or command argument; it is internally generated for the new cluster.

Executed findings:

| Observation | Fresh isolated result |
| --- | --- |
| Expected native/ledger columns | All present; base schema compatible |
| Native `order_cart` primary key | `(order_id, cart_id)` |
| Unique index on `order_cart.cart_id` alone | Absent |
| Two native links for one synthetic cart, different order IDs | Accepted by PostgreSQL; fixture transaction rolled back |
| Custom completion all-history uniqueness | Cart, session and workflow indexes present |
| Native mutation fencing / exact quote consumption / compensation acceptance | Not verified; activation remains false |

The link table's catalog constraints show only its composite primary key in this fresh
configuration. The experiment uses synthetic link IDs, **not created native orders**;
it proves the DB link boundary permits duplicate-cart identities, not a production
end-to-end duplicate-order exploit. Existing custom ledger uniqueness does not cover
all native/direct writers. The script asserts the pinned characterization, so a schema
change requires revisiting the evidence instead of silently marking the test passed.

No new index/trigger is installed to patch the native table. A unique-cart link constraint
alone would discover a collision **after** native order creation and other distributed
workflow effects. Next engineering work is a supported pre-order identity/coordinator
boundary, exact immutable-quote consumption, write protection for the mapped financial
children, and native compensation/stock failure proof—not enabling checkout on this result.

The ignored `.local/checkout-native-schema-report.json` contains catalog/characterization
metadata only; migration output is in `.local/checkout-native-schema-migration.log`.
These are scratch evidence, not deployment acceptance, a schema migration plan for existing
merchant data, or the complete isolated provider/payment/order journey.

## Native order-module transaction and identity follow-up

The same isolated command now also starts the real native module container through
`medusa exec` in its scratch project and calls `Modules.ORDER.createOrders`. No application
backend config, accounts, credentials, subscribers or provider adapter is loaded. Native
in-memory event/locking defaults in this probe are **not** production queue/lease acceptance.

Executed checks:

1. Two valid native order-service calls with identical synthetic attempt-correlation
   metadata create two distinct orders. Metadata/conversation IDs are **not** a unique
   reservation or idempotent-create contract. These two synthetic successful orders live
   only in the new scratch database and disappear with cluster teardown.
2. A two-order batch is deliberately failed at an `order_item` association insertion.
   Scratch-only fault-injection triggers and nontransactional sequence counters prove
   both parent order INSERT attempts occurred and the intended late fault was reached.
   Counts for `order`, `order_address`, `order_summary`, `order_line_item` and `order_item`
   match their pre-batch values after failure; neither failed-batch metadata marker remains.
   This demonstrates rollback within the native order module's transaction for this case.
   Test triggers/functions/sequences are removed before the probe finishes. They are not
   new runtime guards, migrations, event-delivery rollback or payment-compensation proof.
3. A real TypeScript program checks the pinned public `CreateOrderDTO`: it accepts normal
   create input but rejects a caller-supplied `id`. An `@ts-expect-error` fixture must be
   consumed; if the API changes to allow it, the test fails for review. No `as any`, private
   manager or undocumented input is used to force a deterministic order ID.

Source inspection also confirms native complete-cart builds a new order from cart data
without forwarding a pre-reserved order ID; its create-orders step compensates by deleting
created orders. Those are **source observations**, separate from the runtime checks above.
The probe does not run native complete-cart or exercise its distributed compensation.

### Consequence for coordinator design

The simple proposal “reserve an order ID, then pass it to native createOrders” is not
accepted with this public API. The fact that the runtime currently spreads input is not
a supported identity contract. Likewise, “store the attempt in metadata and retry” is
rejected by the real two-order experiment.

The native batch rollback result is a useful local boundary, not a cross-module atomicity
proof. Before cutover, demonstrate a supported way to bind durable attempt admission and
native order creation in one transaction, or implement reviewed persistence enforcement
that rejects a repeated accepted attempt before irreversible effects. Keep exact quote,
stock, link, payment, outbox and compensation boundaries explicit. A process mutex, Redis
lease, workflow ID or late native-link unique index does not establish this by itself.

The source-gated completion helper is unchanged and unaccepted for release. The next
engineering step is transaction/admission integration proof; no merchant deployment or
manual operational writer isolation is being substituted for implementation.

## Atomic admission-to-native-order prototype — isolated, not production accepted

The disposable native-order fixture now tests a candidate **database transactional binding**
boundary. It does not pass an unsupported order ID or access a private Medusa manager.
A scratch-only admission table contains unique cart/admission/order identities and an
explicit authorized/bound state. A native `order` BEFORE INSERT trigger locks the admission,
requires unconsumed authorized state and matching currency, and binds Medusa's generated
order ID. A deferred FK allows this binding to occur before the parent order INSERT
finishes, within the **same native transaction**. Losing concurrent writers raise rather
than updating/replacing/adopting the first order. Separate scratch native-link guards reject
links from a protected cart to a different order, link history changes, order marker/
currency/identity changes and deletion of a bound order.

The guards live only in `scripts/fixtures/native-order-admission.cjs`, copied to the new
scratch project by `test:checkout-native-schema`. They are **not** backend runtime code,
a migration, an active production enforcement layer or provider authorization. The helper
runs only after the outer fixture's disposable-path/loopback/database-user checks. Test
admissions use synthetic authorization, not authenticated settlement or a customer API.

### Passed with actual native createOrders calls

- Two concurrent calls for one admission produce one bound native order; the losing
  transaction leaves no extra order/line-item/association rows.
- Persisted admission resolves the committed generated order ID after the caller ignores
  its result. A repeated create is rejected, not dispatched/adopted again. This simulates
  lost application acknowledgement; it is not a process-kill/DB-disconnect test.
- Unknown admission, wrong currency, rebinding, marker removal, native order deletion and
  protected cart link reassignment/deletion reject. An admission cannot be attached to a
  pre-existing unrelated order. Unrelated ordinary native order creation still succeeds.
- A late injected item-association failure after admission binding rolls back **both**
  admission and native order rows. The known-aborted admission has no order ID; a subsequent
  explicit test retry succeeds. This is **not** permission to retry an unknown outcome.

Test tables/functions/triggers and failure sequences are removed; successful synthetic
orders disappear on cluster teardown. Neither an application migration nor existing
merchant/demo database was changed. Native compensation intentionally cannot delete a
bound order in this experiment, reinforcing why default complete-cart compensation cannot
be accepted unchanged.

### What this does not prove or protect

The first prototype revision checked identity/currency only; the quote follow-up below
adds deferred native order quote/financial-child checks to the same scratch experiment.
**Neither version proves authoritative cart quote admission, provider settlement, native
cart/payment writer fencing, stock reservation, event outbox or safe refund/compensation.**
SQL roles and authenticated admission creation are not production-hardened here. Marker
secrecy is not an authorization mechanism. The prototype also does not run full native
complete-cart, multiple process replicas, lease loss or crash recovery. No production
deployment may use this prototype as a completed coordinator.

This establishes a concrete atomic-binding mechanism to harden, replacing the unsupported
caller-ID approach. Next: bind admission to immutable quote and authenticated configuration/
settlement evidence; enforce creation-time financial equality in the native transaction,
protect the mapped native writers and order/link history, then implement the dedicated
coordinator/stock/outbox/reconciliation path and run full journey/fault acceptance.
M5 remains unfinished; this is engineering work, not a merchant deployment prerequisite.

## Deferred native quote/financial-child prototype extension

The scratch admission fixture now installs deferred constraint triggers on native order,
address, summary, item/association/tax/adjustment, shipping/association/tax/adjustment and
credit-line tables. At transaction commit, they compare a deterministic relational JSONB
projection against immutable expected-quote evidence. Native row IDs/timestamps are not
prices; regenerated IDs are omitted, rows are sorted deterministically, exact stored numeric
and raw numeric fields are retained. Customer/header/address, summary current/original
pricing, quantities, unit-price overrides, tax/discount/shipping/credit content are included.
The admission is bound during parent INSERT; quote constraints run after native flush of
its related rows, before successful commit. Mismatch rolls back both native rows and binding.

Executed fixture acceptance:

- Native creates with differing unit price, quantity, tax, discount, shipping, credit or
  email reject as **Admitted quote mismatch**, not an incidental malformed-input error.
  Counts and authorized/unbound admission state are restored after every rejected create.
- A nonempty matching quote with item and shipping taxes/adjustments, credit and address
  succeeds despite regenerated native row IDs.
- Raw SQL changes to order quantity/unit price, item soft-delete, taxes, adjustments,
  shipping, shipping taxes/adjustments, credit, address or summary pricing reject. Removing
  an order-item association rejects. Checks cover affected old/new order identities for
  association events rather than trusting only the new owner.
- Expected-quote/admission identity evidence cannot be rewritten or deleted; financial
  table TRUNCATE is blocked while a bound admission exists. These are test guards, not
  least-privilege role acceptance or protection against a database owner disabling them.
- A fulfillment-counter update preserves the quote projection and succeeds. This is only
  a compatibility check on those columns, not native fulfillment workflow acceptance.

**Quote provenance limitation:** the expected quote in this experiment comes from an earlier
synthetic native reference order with controlled input. It is not yet generated atomically
from an authenticated shopper cart, immutable reservation or verified provider obligation.
The experiment proves commit-time relational equality and transaction rollback mechanics,
not that the trusted expected evidence was correct. It is not sufficient for activation.
Only selected summary pricing fields are frozen; payment/refund/accounting transitions need
separate verified invariants, and order amendments require an explicit accepted policy.

No native-cart/payment/inventory protections, production migration, dedicated checkout
coordinator, runtime integration or gateway activation were installed. All experimental
DDL is scoped to the newly created test cluster and removed during fixture cleanup/teardown.
The source runtime remains unchanged. Full M5 engineering and isolated journey acceptance
remain outstanding; no merchant deployment task is being substituted for them.

## Native cart/payment freeze and real-process termination experiments

The disposable native fixture now additionally invokes real cart and payment-collection
module methods. Test-only deferred constraints compare stored relational evidence for
cart/header/address/items/taxes/adjustments/shipping/credits and linked payment collections,
sessions, payments, captures and refunds. The evidence includes raw amounts, provider
identity, session data/status and old/new relation ownership through graph re-reading.
A frozen collection cannot acquire another active cart owner. Evidence cannot be rewritten,
deleted or truncated; protected-table truncation rejects while a freeze exists.

Executed cases (all isolated):

- Native cart email/line quantity updates and native payment-collection amount updates reject.
- SQL currency/completion/soft-delete/address/quantity/raw-price changes, line deletion or
  reassignment, inserted tax/discount/shipping/credit rows reject.
- Session provider/amount/data/status edits, session/payment collection reassignment,
  payment amount/cancellation, capture/refund insertion and cart-payment link deletion/
  reassignment reject. Adding a second active cart owner for the collection rejects.
- Two concurrent native cart/line mutations both reject; unrelated native cart updates pass.
- A child-row transaction begun **before** freeze capture but committed **after** it rejects.
  Stale evidence captured before a committed cart edit also rejects on insertion.

This version deliberately serializes checks/capture with one test advisory lock and scans
**all** frozen carts. It proves mechanics, not production performance, least-privilege
access, ownership authentication, quote validity or tenant configuration. It over-freezes
payment status, accounting and completion: a dedicated verified transition policy is still
required before any native complete-cart/authorization/capture/refund workflow can run.
It does not freeze catalog/inventory/promotions or provide a production admission API.
There is no runtime migration or integration. Do not deploy these test triggers.

### Real native worker termination

Two additional scratch subprocesses load actual Medusa/order services against the fresh
cluster. They are deliberately killed with SIGKILL by the fixture:

1. A trigger blocks the worker inside native order-item insertion, **after** parent insert
   and admission binding. PostgreSQL's waiting advisory lock proves the kill point. After
   process termination the artificial blocker is released; the fixture obtains the admission
   row lock and observes authorized/null binding plus unchanged counts across order,
   addresses, summary, items, taxes, adjustments, shipping and credits. A subsequent create
   succeeds **only after this observed rollback**.
2. Another worker commits its native order and writes a test-local acknowledgement marker,
   then is killed before parent-side consumption. Bound identity and the order survive;
   lookup resolves the committed order, and a second native create rejects without extra rows.

Important finding: killing an application does **not** guarantee immediate cancellation of
already executing PostgreSQL statements. With an artificial database blocker, rollback was
not observable until that blocker was released. Cleanup releases it before DDL; production
recovery must inspect durable state/locks, not interpret a dead process or timeout as an abort.

The second case is real process death after confirmed commit with parent-side acknowledgement
not yet consumed; it is **not** an HTTP socket/proxy failure, lost provider response, cluster
failover or full checkout process-crash acceptance. Neither test exercises stock reservations,
workflow compensation or notification outbox recovery. Earlier synthetic ignored-result
checks remain distinct from these actual subprocess termination checks. Activation remains false.

Follow-up negative cases: a collection already shared **before** freeze capture rejects,
not just one shared afterward. Capture and deferred mutation checks explicitly require
READ COMMITTED in this experiment; repeatable-read capture and mutation transactions reject.
An advisory lock alone does not refresh a transaction's old MVCC snapshot. Production must
specify and test its supported isolation levels rather than silently accepting this gap.

### Native workflow hook placement is not a complete admission boundary

Inspection of the pinned native complete-cart workflow shows `validateCartPaymentsStep`
and `compensatePaymentIfNeededStep` registration before the public `validate` hook. The hook
is documented as before order creation/payment authorization, but that is not proof it
runs before every payment compensation effect. Throwing from that hook alone must not be
accepted as a universal side-effect-free refusal for an already-captured protected session.
No such hook was installed as a substitute for the dedicated coordinator. Native order
module calls also lack an authoritative cart identity until the later cart/order link; an
optional metadata marker cannot classify every unrelated native create as protected work.
The production boundary needs an explicit trusted admission writer/permission model and
verified native workflow rejection/compensation policy, not marker secrecy or hook timing
assumptions. These requirements remain engineering work, with activation closed.

## Cart-derived semantic quote comparison primitive

`src/lib/checkout-persistence/order-quote.ts` now defines `cart-order-quote-v1` for
fully loaded, **serialized server-side** cart/order DTOs. It canonicalizes exact decimal
representations without rounding, compares raw amount/quantity evidence against its scalar
when supplied, sorts child rows as multisets, and excludes regenerated row IDs/timestamps.
It includes explicit customer/region/sales-channel/email/currency/locale headers, address
content, totals, item/variant/product content, quantity/prices/flags, taxes, discounts,
shipping and credits. Metadata key order is canonicalized; metadata values remain evidence.
Required header loads, addresses, relation arrays and positive fiat-representable totals
must be present. Missing relations never compare equal merely because both were unloaded.
Source traversal and normalized evidence sizes/depths are bounded, executable accessors
reject without execution, and errors do not echo source evidence. Hash equality is
comparison only: neither the hash nor a TypeScript value authenticates its provenance.

The native freeze fixture now creates a new native cart, adds nonempty item/shipping taxes
and discounts plus a credit, freezes its relational graph, retrieves the full calculated
native cart DTO and derives expected quote content **before creating any order**. A test-only
explicit allowlist maps its stored content to public `createOrders`. The resulting real
native order matches the cart-derived semantic quote despite new IDs. Variant tampering
rejects and a subsequent native cart mutation still rejects through the freeze fixture.

This is a new comparison proof alongside, **not a replacement for**, the earlier deferred
reference-order projection experiments. The new semantic comparator currently executes
**after** native create returns, for diagnostic acceptance in a disposable DB. It is not
a production commit guard, does not undo an already committed mismatched order, and must
not be wired into checkout as if it provided atomic admission. Its source cart/fixture is
synthetic, not an authenticated shopper/provider settlement. The test allowlist is not the
production order coordinator, catalog validator, inventory mapper or a supported substitute
for the native full checkout workflow. No reference order is used by this new case, but
production immutable-quote consumption and authenticated provenance remain open.

One executed fixture initially produced a USD total with sub-cent precision after tax and
discount calculation. The comparator correctly refused it instead of rounding it to fit.
The matching fixture uses exactly fiat-representable pricing. A production pricing/rounding
policy must be accepted upstream; quote comparison must not silently invent that policy.

Six pure tests additionally cover representation/key/row order invariance, duplicate-row
multiplicity, changed ownership/delivery/financial fields, missing evidence, raw disagreement,
malformed/unsafe values, cycles/resource bounds and redacted failures. These run as part of
`pnpm test:payment-connection`. No native schema migration or runtime route was activated.

## Cart-derived admission enforced at commit — disposable extension

The cart-derived fixture no longer relies solely on its post-create diagnostic. A new
`scripts/fixtures/native-cart-order-admission.cjs` installs a **test-only** admission table,
parent INSERT binder, immutable-evidence guard and deferred native relational constraint
checks. Expected content comes from the frozen cart's calculated DTO before native create;
no earlier native order is consulted. A deferred FK allows generated order identity to be
bound during parent INSERT while still rolling back if any later native operation fails.

The SQL comparison mirrors the semantic quote's header/address/item/product/variant/flags/
tax/adjustment/shipping/credit content. JSONB key ordering and multiset normalization are
explicit; metadata arrays retain their own order. Numeric text is canonicalized without
rounding and supplied raw/scalar disagreement rejects. Native shipping adjustments do not
store `is_tax_inclusive`; the missing flag normalizes to false, matching the DTO comparator.
The commit guard compares original summary total with the cart's accepted total and
requires surviving current/original summary totals to retain that value. It does **not**
independently derive the other four computed DTO totals in SQL; the full JS DTO comparator
still checks those after the successful native call. Thus the SQL and JS projections are
related but intentionally not claimed to be identical full pricing calculations.

Executed real native service/SQL tests:

- Different quantity, variant, email, shipping amount, removed credit, item tax or discount
  cause **Cart-derived quote mismatch** at commit. Counts across all twelve native order/
  address/summary/item/tax/discount/shipping/credit tables return to baseline, and admission
  remains unbound after each rejected creation.
- Two concurrent matching native creates produce exactly one successful bound order;
  the second fails **Cart-derived admission unavailable** without replaying committed work.
- The admitted native order still matches the full cart DTO semantic comparator.
- Tested later item/variant/quantity, tax/discount, shipping/tax/discount, credit deletion,
  raw-price or summary changes reject. Expected admission evidence cannot be rewritten.

This supersedes only the earlier **post-create-only nature of this disposable case**.
The production comparator remains a pure source primitive with no transaction/migration
integration. The test guards use full admission scans, test-owned DDL and synthetic evidence;
there is no least-privilege or authenticated admission writer acceptance. Evidence insertion
is performed by the fixture; a FK to a frozen cart does not authenticate quote provenance.
Optional marker possession is still not authorization. Complete-cart compensation, native
cart/order-link policy, inventory, event outbox, verified provider settlement/configuration,
live drain/disable and full journey are not implemented by this extension. No production
migration, existing database change or source-release gate opening occurred. **M5 remains open.**

## Fresh settlement evidence groundwork — provider adapter, still gated

The dormant NOWPayments adapter now exposes internal `verifySettlementForAdmission`.
Callers supply a server-owned quote hash and exact session/fiat obligation; these are checked
against the signed session and recorded invoice attempt **before** a remote read. A successful
result is a frozen, allowlisted `nowpayments-settlement-read-v1` record with account, attempt,
request hash, session, invoice, payment, reference, exact fiat/crypto amounts and local read
start/verification times. No API/IPN/binding secret, session signature, checkout URL or raw
provider response is included. Ordinary framework lifecycle methods retain their existing
`status`/`data` response shape; they do not serialize the new evidence record.

Ownership checks were strengthened for all lifecycle reads: deterministic attempt ID,
session key/reference, undeleted attempt and immutable creation request hash are recomputed.
The request hash uses current callbacks/approved currencies/ticker/settlement policy in the
same format as invoice creation. Configuration drift now refuses reuse instead of silently
assessing an old invoice under different creation configuration. This intentionally fails
closed; it does not implement credential rotation or draining old configuration versions.
A payment binding must have matching deterministic ID/key, attempt/account and payment identity.

After the fresh provider GET, attempt identity/state/invoice and the single payment binding
are re-read and compared with snapshots from before the request. Changes or DB failures
refuse evidence. Local clock reversal or a read/recheck window exceeding 30 seconds refuses
evidence. Captured eligibility still requires the existing exact-finished settlement policy,
matching invoice/reference/fiat/ticker and exactly paid crypto amount. Provider failures,
nonfinal/refunded/expired/partial/overpaid data, copied callback fields or a previous evidence
record cannot substitute for another fresh GET. No automatic financial writes/retries added.

Provider fiat conversion now uses the exact minor-unit parser. The installed framework's
BigNumber/raw input forms remain supported through exact internal decimal text, rather
than rounded JS conversion. A raw/class amount with sub-cent precision rejects before any
invoice request, including differences smaller than JS number precision.

**Not durable authorization:** this record is not a bearer token or a signed/capability API,
and a serialized copy must never be accepted from a request/callback. The quote hash is a
trusted internal caller's supplied binding, not proof the adapter authenticated that cart.
It contains no merchant credential-version or settings-revision binding. Post-GET re-reads
narrow the race but do not prevent a change after the last read, ABA changes, or configuration
changes outside the observed fields. The production coordinator must validate fresh evidence,
quote/configuration/credential identity and lifecycle state under its transaction locks.
No route or dedicated coordinator consumes this new method yet; source activation stays false.

The mocked adapter suite now has twelve cases and is included, together with existing
completion tests, in `pnpm test:payment-connection` (88 total passing tests at this checkpoint).
Tests use a fake provider client/ledger/lock, not authenticated live provider traffic, native
full checkout startup, settings-backed credential selection or production concurrency proof.
The disposable native-schema suite remains separate. No existing migrations were applied.

## Connection/credential metadata locking primitive

`src/lib/checkout-persistence/connection-version.ts` adds internal
`lockAdmissionConnectionVersion(trx, installationId, expected?)`. It requires an actual
caller-owned READ COMMITTED Knex transaction and locks the NOWPayments singleton with
`FOR UPDATE`, followed by selected immutable credential metadata with `FOR SHARE`. Locks
remain owned by the caller until that transaction commits/rolls back. There is no nested
transaction, auto-retry, network I/O, environment loader, ciphertext/decryption access or
schema/state mutation. The caller is responsible for bounded lock timeout and for keeping
provider I/O outside the critical section.

The returned frozen metadata includes installation, revision, credential-version ID and
vault-key ID. An expected snapshot must match all fields. Missing/deleted/malformed rows,
wrong installation/gateway, missing credentials, invalid revision or unsupported isolation
reject with a fixed, redacted error. Only `enabled` is accepted. `configured`, `ready`,
`disabled` and `draining` refuse; safe completion of pre-existing payable obligations during
drain requires durable per-invoice configuration binding and is deliberately not invented
by this primitive. A matching snapshot is not a bearer token or permission to create orders.

Executed on the existing three real gateway-settings migrations in a fresh isolated cluster:

- Same enabled snapshot can be revalidated; output contains metadata only.
- Revision drift, credential reassignment, wrong installation/expected vault key, soft-delete,
  non-enabled states, repeatable-read and nontransaction handles refuse.
- A competing disable UPDATE with 100ms lock timeout fails with PostgreSQL `55P03` while the
  caller holds the validated connection lock. After caller commit, disable succeeds and
  the previous snapshot refuses. This is a real row-lock test, not mocked lock behavior.
- Synthetic `enabled` setup exists only in the already disposable repository test. No
  production activation endpoint was added and no existing database rows were changed.

**Integration limit of the metadata primitive alone:** no runtime coordinator invokes it yet. It does not prove
that the provider GET used the indicated encrypted credential: that requires a version-aware
credential resolver and binding the actual provider instance/read to the same immutable
version. The base settlement evidence remains v1 and does not contain this metadata. Merely
attaching this snapshot to that result would not be accepted as credential-version proof.
Atomic quote/evidence consumption, settings revision transition policy, native writer fences,
least privilege, stock/outbox recovery and full journey remain engineering work. All gates
remain closed. No new migration is required/installed by this change.


## Version-aware credential resolution for fresh settlement reads

The follow-up `versioned-settlement.ts` closes the **read-path** credential provenance gap
identified above, without claiming production admission integration. Internal
`readVersionedAdmissionSettlement` snapshots/locks enabled connection metadata, selects only
that immutable row's sealed API key, checks vault-key identity and decrypts with installation/
version/field-bound AAD. It constructs the real provider adapter with this key (overriding
any extra caller-supplied API-key property); there is no environment API-key fallback.
Trusted installation callbacks/account/asset policy remain server-supplied and must match
the durable attempt's creation request hash through the adapter checks.

The capture transaction ends **before** the provider GET. On completion, a second transaction
re-locks/revalidates the exact enabled connection/credential revision. Verified evidence is
returned only if unchanged, as an internal frozen envelope containing the connection version
and the adapter's fresh settlement record. Pending/review remain evidence-free. Wrong vault
keys, decryption errors, disabled/configured/draining state, provider failure or revision/
credential drift throw a fixed redacted error. There are no financial writes, invoice/order
creation, automatic retries, registration or activation in this function.

A disposable real-migration PostgreSQL test uses real vault decryption, real adapter and
real client response parsing, with an intercepted global fetch (no outbound traffic) and
synthetic ledger rows. It verifies the actual GET header contains the key selected from
the vault, not an extra caller key; output excludes the key. A different vault key cannot
fall back or issue a GET. Inactive/draining connections refuse before GET. A disable/revision
UPDATE commits from within the fake transport while a short lock timeout is set, proving
network I/O runs outside the connection lock; final revalidation then refuses the result.
The combined suite now has 90 passing tests at this checkpoint.

**Still not final authorization:** a change after the final recheck remains possible until
an admission transaction revalidates/retains all identities under its locks. No coordinator
or HTTP route consumes this new function. It does not persist immutable per-invoice settings
versions, implement rotation/drain for pre-existing invoices, select an approved live asset,
prove merchant eligibility, bind cart ownership, fence stock/writers, or create an outbox.
The test ledger/transport are synthetic; full native checkout/startup and real provider
acceptance remain unperformed. Production source gates and existing DBs remain unchanged.

## Locked settlement-read revalidation primitive

`lock-settlement-read.ts` adds an internal caller-transaction validator. Versioned read
results are now registered in a module-private process-local WeakSet. A serialized copy,
spread copy or fabricated object cannot pass provenance validation; the envelope and its
nested connection/settlement records are frozen. Restart requires a new provider read for
settlement validation, **not** permission to replay a dispatched native order. This registry
is neither durable authorization nor a one-time dispatch/consumption journal.

Given trusted frozen-cart context, the validator checks exact session/fiat/account/quote
and crypto settlement content, re-locks the same enabled vault version, checks the ready
checkout guard/snapshot/pricing/provider, and locks/revalidates the recorded attempt and
payment binding. Bindings are checked across all history: a soft-deleted second binding is
not ignored as if it removed a potentially payable remote obligation. The query requires
exactly one undeleted historical binding, with matching deterministic payment ID/key and
account. Freshness is checked against PostgreSQL `clock_timestamp()` **after** waiting for
locks: evidence older than 30 seconds from read start, reversed or future-dated refuses.
No caller-provided clock can extend its lifetime.

Lock order is connection, credential metadata, checkout guard, binding-table SHARE lock,
attempt row, binding rows. Locks remain with the caller until commit/rollback. The table
lock prevents INSERT/UPDATE/DELETE/TRUNCATE from introducing changed or extra bindings,
including resurrection of soft-deleted rows, from noncooperating SQL writers while the
caller works. It intentionally blocks **unrelated** binding writers too. Contention,
lock-order compatibility, deadlocks/timeout handling and throughput are not production
accepted; no retry/takeover mechanism is included. Caller must set a bounded lock timeout.
There is no provider I/O, secret selection/decryption or DML in the validator.

The existing disposable PostgreSQL repository test now additionally applies all thirteen
real ledger migrations, inserts synthetic attempt/binding/guard rows and uses actual SQL
reads instead of its earlier fake ledger object. Real vault/adapter/client-parser calls
still use an intercepted fake provider GET. Added executed cases:

- Genuine in-process evidence validates; copied/fabricated evidence refuses.
- Wrong cart/session/provider/quote/snapshot/pricing/account/fiat context refuses.
- In-transaction changes to checkout state/deletion, attempt state/invoice, payment identity/
  deletion and extra active or soft-deleted bindings refuse and roll back.
- Provider-read records minted with a past or future application clock refuse against the
  real DB clock without sleeping or accepting a request-supplied freshness override.
- Concurrent disable, checkout-state and attempt-state updates time out with `55P03` while
  caller locks are retained. An INSERT for a **different valid attempt** also times out,
  proving the binding-table protection is not merely the original parent's FK row lock.
  After caller commit the INSERT succeeds; the lock is demonstrably released.
- The vault resolver now allowlists adapter construction fields rather than forwarding
  arbitrary options: extra caller API-key or transport properties cannot override selection.

**Integration limits:** no runtime coordinator or route invokes this validator. It does not
prove authenticated frozen-cart context, native cart/payment graph immutability, approved
merchant/asset eligibility, stock, order/cart link integrity, durable unique admission,
immutable per-invoice settings, outbox or safe compensation. A later admission transaction
must actually persist/dispatch the accepted work exactly once while retaining the required
boundaries. Revalidating this record alone cannot create/recover an order. Existing source
gates, merchant data, demo and previews remain unchanged; no new migration was installed.
The combined payment suite remains 90 tests, with these assertions inside the expanded
real-PostgreSQL subtest; native-schema characterization remains a separate suite.

## Durable admission evidence journal — reservation only

`Migration20261217100100` adds `gateway_order_admission`, an SQL-only append-only journal.
It is intentionally not a generated MedusaService CRUD model. All-history unique cart,
session, attempt and payment-key identities prevent a second reservation; attempt/payment
keys reference their real ledger records with restrictive deletion. The record retains
canonical quote/hash, selected credential/revision metadata and allowlisted connection/
settlement evidence. No ciphertext or decrypted key is stored. There is no native order FK,
order ID, dispatch state transition or stock/outbox in this schema yet. `reserved` is the
only accepted state. UPDATE/DELETE/TRUNCATE reject, including no-op updates. Downgrade locks
the table and refuses while evidence exists. No cross-optional-module FK is added for vault
rows; the reservation validator locks/checks those rows and retains their identity evidence.

`reserveOrderAdmission` checks the serialized source cart ID, canonical quote hash/currency
and exact claimed amount, then invokes the process-provenance/locked settlement validator
in the caller's transaction before inserting the journal row. Canonical quote content is
captured before asynchronous work. It never dispatches/replays/adopts a native order and
does not silently return a prior reservation as permission to retry. Database duplicate
identity errors remain failures for future coordinator reconciliation. No route invokes it.

Executed on disposable real settings + **fourteen** ledger migrations:

- Wrong claimed amount refuses before insertion.
- An injected caller abort after reservation rolls back the journal completely.
- Concurrent identical reservations produce exactly one row/winner and one `23505` loser.
- Stored quote hash, selected credential version, payment identity and reserved state match;
  synthetic decrypted key is absent from serialized journal content.
- No-op update, delete, truncate and downgrade-with-evidence reject.
- Actual pinned native Medusa migration/fixture suite also passes with the new migration.

**Not yet production order admission:** the trusted input cart is not captured/frozen by
this helper and ownership is not established by possession of its ID. Context trust/native
financial freeze, accepted inventory policy, atomic native generated-order binding,
least-privilege SQL writer roles, explicit dispatch/compensation/recovery/outbox and settings
drain remain unimplemented integrations. Append-only reservation is not a completed order
and must never display order success. The migration has been run only on disposable test
clusters; no existing merchant/demo DB received it. Fourteen ledger migrations now remain
unapplied there (plus the previously unapplied security/settings migrations). Source gates
remain false and frontend preview servers/builds were not touched.

## Locked native cart capture entry point — temporary global boundary

`capture-native-cart.ts` now loads native cart/header/address/items/taxes/discounts/shipping/
credits directly through the caller's READ COMMITTED transaction. Before querying, it takes
SHARE locks on all nine native financial tables, preventing even noncooperating child-row
INSERT/UPDATE/DELETE/TRUNCATE during capture. It refuses missing/deleted/completed carts,
missing referenced addresses, unsupported isolation, nontransaction handles and bounded row
count violations. Native numeric price text and supplied raw numeric evidence are compared
before total decoration, so decoration cannot hide an inconsistent stored raw/scalar pair.
No prices are converted to JS numbers by capture; quantity is normalized and subsequently
checked as a positive safe integer by the canonical quote validator.

Totals use the installed pinned Medusa `decorateCartTotals` and raw-property utility,
not an independently invented SQL tax/rounding formula. The serialized complete graph then
passes the existing canonical quote/fiat precision/resource bounds. The disposable native
fixture compares this captured quote/hash with real `cartService.retrieveCart` for its
nonempty item/shipping taxes/discounts, credit, address and variant case. Both match. Actual
competing child quantity UPDATE and tax INSERT time out with `55P03` while capture retains
its locks. Missing cart, repeatable-read and nontransaction handles reject.

`reserveCapturedNativeOrderAdmission` composes this capture with journal reservation in the
same caller transaction. Thus callers can no longer substitute arbitrary DTO content via
this entry point. The lower-level DTO reservation helper remains internal groundwork; no
route uses either entry point. Payment repository/journal tests remain separate from native
capture tests: a complete native capture + real vault/provider + journal integration has
not yet been exercised in one accepted full journey.

**Temporary boundary only:** these locks are table-wide, block unrelated cart writes and
are released when caller commits. They do not install permanent cart/payment freeze across
provider reads and later order creation. Native-payment tables, catalog/promotions/inventory
and shopper authentication are outside capture. The wrapper takes native-table locks before
the metadata/ledger lock order; full coordinator lock-order/deadlock/throughput policy is not
accepted and no automatic retry is provided. A durable native freeze and dispatch transition
must be committed under the right identity boundaries before these temporary locks can be
released safely. No production activation or migration application is implied. Existing
merchant/demo DB and both running frontend builds remain untouched.

## Combined native/vault/provider-read/journal test

The disposable Medusa schema harness now loads the real gateway-settings module alongside
the ledger module, applies all fourteen ledger and three settings migrations through the
actual native migration runner, and invokes `native-admission-integration.cjs`. The fixture
checks its scratch directory/DB user before doing any work and never loads the project's
real environment. A random synthetic vault master key exists only in process memory.

Unlike the separate component tests, this composition uses real registered native cart,
payment and paymentLedger services in the same scratch Medusa container. It creates a
native USD cart with variant content, address and nonempty tax, a native payment collection,
a linked native session with signed data, real ledger attempt/binding/guard rows and an
encrypted credential saved through the real draft repository. Fixture-only SQL switches
the synthetic connection to enabled; this is **not** an activation endpoint or verification
of production activation prerequisites. No real credentials are entered.

The real version-aware resolver decrypts the saved immutable key; the real provider adapter
and client parser perform a simulated finished/exact payment read through intercepted global
fetch. The fixture checks fixed provider GET path/method and the selected synthetic key.
No outbound provider traffic, Redis connection, invoice POST, native order creation or
notification send is performed by this composition. It captures native quote content and
reserves the immutable journal through `reserveCapturedNativeOrderAdmission` in a real
transaction, without handing that entry point a caller-built cart DTO.

Executed negative/commit cases:

- A real committed native line quantity change **after** provider read causes reservation
  quote mismatch and leaves no journal row. The fixture restores its synthetic row explicitly.
- A real connection disable/revision update after provider read refuses reservation and
  leaves no journal row. Restoration occurs only in this disposable fixture, not a runtime API.
- Injected caller abort after native capture/journal INSERT rolls back the reservation.
- Matching native capture commits one reservation with exact canonical quote/hash, selected
  credential installation/version and payment identity; decrypted key is absent from evidence.
- A repeated reservation fails unique identity rather than authorizing replay or another order.

This closes the previously untested **native capture + real vault/ledger services + simulated
provider read + journal** composition. It does not close the full checkout journey: native
payment/session rows are fixture-created, not driven through a registered live provider;
shopper HTTP authentication, authenticated cart ownership, native-payment mutation fencing,
durable per-cart quote freeze, catalog/stock reservations, bound native order dispatch,
notification outbox and crash recovery of that combined flow remain unfinished. A temporary
table lock still ends at reservation commit. The report explicitly states zero orders
dispatched, no durable native freeze and `production_accepted=false`. Activation stays false.

## Initial native payment obligation validation under reservation locks

`lock-native-payment.ts` now runs within `reserveCapturedNativeOrderAdmission`, after native
cart capture and before locked ledger/journal reservation. It takes temporary global SHARE
locks on cart/collection links, payment collections, sessions, payments, captures and refunds.
All-history graph checks require exactly one undeleted cart link, one historical owner of
that collection and one undeleted expected pending session. Shared links and soft-deleted
extra links/sessions refuse: deletion is not proof an old external obligation expired.

Collection/session fiat currency, scalar and raw amounts must exactly match trusted context.
Collection must be undeleted, incomplete, `not_paid`, with null/zero authorized/captured/
refunded totals; raw totals cannot conceal a nonzero amount. Session must be pending,
not authorized, use the expected provider/session identity and retain the exact signed
attempt/session/account/signature projection used for the fresh provider read. Existing
payment records found through **either** collection or session identity refuse, including
soft-deleted history. Since this is the initial path and payment children FK-reference
payment records, it does not adopt prior captures/refunds or attempt a recovery transition.

The versioned read resolver retains the signed-session projection in a module-private
WeakMap keyed by the process-local verified envelope; the journal/envelope does not expose
the signature. A native session's altered signature now refuses even if its attempt/session/
account fields still look correct. Read inputs and signed fields are synchronously copied
before async work; the native-reservation wrapper snapshots primitive context before capture.
This does not turn signatures into cart-owner authentication or a durable dispatch token.

The combined actual-native Medusa fixture adds eleven rejection cases: changed collection
amount/authorization, wrong session provider/raw amount/state/signature, deleted link,
soft-deleted additional link, shared owner, soft-deleted second session and soft-deleted
payment history. Every failed transaction leaves zero journal rows. A separately connected
session-state UPDATE times out with `55P03` while the otherwise-valid reservation holds its
native graph locks; caller abort rolls that reservation back before the final successful one.
Payment suite remains 90 tests with native cases reported separately; typecheck/native suite pass.

**Policy/coverage limits:** this is a conservative **initial admission only** validator.
It deliberately refuses already-authorized/captured native sessions and all existing payment
records rather than guessing safe adoption/refund semantics. SHARE locks are table-wide and
end with the caller transaction, not a durable native freeze after journal commit. There is
no native authorize/capture/compensation/recovery transition policy, catalog/stock protection,
shopper authentication or bound order/outbox dispatcher. No production route calls it;
merchant/demo DB and running previews are unchanged. M5 remains incomplete and source-gated.

## Durable initial financial freeze committed with reservation

`Migration20261217110100` adds `gateway_admission_freeze`, an append-only SQL table referencing
the immutable admission journal, with unique cart identity and a versioned native graph
fingerprint. This is the fifteenth ledger migration. Native cart/payment triggers are **not**
created inside module migration order: explicit internal `installInitialAdmissionFreezeGuards`
runs in a caller transaction only after all native tables exist. It requires exclusive locks
on the native financial tables plus journal/freeze tables and refuses existing admission
history. No startup auto-install, HTTP installer or deployment action was performed.
The disposable native harness calls this primitive explicitly before its combined fixture.

The installer creates deferred native financial graph checks and truncate guards across the
nine cart financial tables plus cart-payment link, collection, session, payment, capture and
refund tables. Commit-time checks compare frozen native graph fingerprints and reject added
collection owners, including all-history links. Global advisory serialization plus ordered
freeze-row locks make the current implementation deliberately conservative; full scans and
unrelated-writer contention are still not production performance/lock-order acceptance.
Only READ COMMITTED mutation/capture transactions are supported; unsupported isolation refuses.

`reserveCapturedNativeOrderAdmission` now inserts the journal **and durable freeze** in the
same transaction. It requires the enabled native check/truncate triggers on every protected
table before insertion, and the freeze insert validates journal/cart identity and current
graph equality. No missing-schema/disabled-guard fallback dispatch is possible through this
entry point. The lower-level DTO journal primitive remains test groundwork and does not
install a freeze; no production route calls either helper. Guard presence checks are not
least-privilege proof against a DB owner altering function definitions/disabling triggers.

The persisted evidence is `native-freeze-sha256-v1`, computed with PostgreSQL SHA-256 over
the relational JSONB graph; native row identities/history and sensitive session data affect
the fingerprint without duplicating their values into the freeze table. The graph is read
server-side; the table stores only hash/version, identity and timestamps. The journal still
retains the accepted quote/customer delivery content needed for fulfillment; this is not a
claim all retained checkout evidence is anonymous. Freeze rows cannot be updated/deleted/
truncated. Downgrade refuses retained evidence or installed native guards. No generic
unfreeze, expiry, lease takeover, uninstall, compensation bypass or transition API was added.

Executed extended combined-native tests:

- A successful reservation persists exactly matching freeze/journal identity; caller abort
  rolls both back. Disabling a required guard makes reservation fail and leaves neither row.
- Post-commit native service cart email/quantity changes reject. SQL completed-at/address/
  tax/line-delete, session status/signed-data, link deletion, collection amount and inserted
  payment reject; shared collection ownership also rejects. Native financial table truncate
  and freeze update/delete/truncate reject. The graph fingerprint remains unchanged.
- An unrelated native cart create/update still succeeds. A fresh, separate `medusa exec`
  worker loads the real native cart service and confirms the committed freeze rejects its
  email/quantity writes too. This is separate-process enforcement, not cluster failover or
  a full worker-crash recovery test.
- Freeze JSON contains neither the synthetic signed-session signature nor customer email.
  These values remain covered by the digest, not copied to that table.

**Initial freeze only, not milestone completion:** ordinary native authorize/capture/cart
completion writes are deliberately blocked along with conflicting writes. No accepted
trusted transition exists yet for order creation, native payment/accounting recording,
cart completion, fulfillment-linked effects, refund/compensation or recovery. The native
order prototype still uses distinct scratch-only admission tables, not this journal's final
production binding. Shopper ownership, stock/catalog reservation, outbox and full simulated
checkout/browser journey also remain open. Thus the persistent freeze is useful safety
infrastructure but cannot be activated as a complete payment workflow. All production gates
remain closed. Fifteen ledger + three settings + two security migrations remain unapplied
to the merchant/demo DB; previews are unchanged. Native suite, payment 90 tests, typecheck
and diff checks pass at this checkpoint.

## Integrated reserved quote → real native order and cart link

The combined path now goes beyond a journal-only result. `materializeAdmissionOrder`
loads the immutable reservation/freeze, reconstructs the canonical DTO, verifies its hash,
and creates through the **public native order module**. It uses only accepted stored quote
content, not live catalog re-pricing or a client-supplied order DTO. A separate copy is sent
to native create because the pinned native service mutates its input objects. Customer
notification is disabled for this initial materialization; it is not a finalized checkout.

`Migration20261217120100` adds append-only `gateway_admission_order` with unique admission/
order identity. Explicit post-native-schema `installNativeAdmissionOrderGuards` installs the
deferred native FK, binding trigger, relational quote constraints, native identity/link
mutation guards and truncate guards. The native parent BEFORE INSERT locks the actual journal,
requires its durable freeze and inserts the generated order ID into the binding. The parent
AFTER INSERT creates the deterministic native `order_cart` link in the **same transaction**.
Late child/quote failure rolls back order, binding and link together, retaining the original
reservation/freeze for diagnosis. Link identity, reassignment, deletion and conflicting
protected-cart/order link insertion reject. No adoption of unrelated native order is offered.

The relational checks reuse the tested cart-derived content comparison against the **actual
journal** (not another scratch admission table). They compare item/product/variant/flags/
quantity/price, address/header, taxes/discounts, shipping and credit content plus original/
current summary total before native commit. They do not independently recompute every
subtotal/tax subtotal in SQL; the complete DTO comparator checks those on readback. Quote
mismatch cannot be used to commit a differently priced order under the same admission.

Repeated materialization reads the persisted binding, verifies the unique cart/order link
and full canonical order quote, then returns the same `phase=materialized` identity. On a
native exception the function performs **read-only** binding reconciliation; it never retries
create within that call or deletes a committed bound order as generic compensation. Concurrent
initial calls serialize on journal binding and resolve one order. Process-local settlement
read evidence is not needed to invent/replay a new order on a committed binding lookup.
This phase is deliberately not returned as `checkout complete`, paid accounting, fulfillment
permission or customer-facing success. No route/provider is registered/activated by it.

Executed in the combined real Medusa/vault/ledger/native fixture:

- After real native capture and simulated fresh provider verification/reservation, inject
  a late `order_item` failure. No native order, binding or cart link remains; original
  reservation/freeze survives. This is an observed rollback, not assumed timeout recovery.
- A direct native create with wrong quote content and this admission marker refuses at
  commit without native order/binding rows.
- Two initial materializations return the same real order; total order count rises by one,
  with one immutable binding and one native cart/order link.
- Repeated materialization reads the same identity without creating another order.
- Bound order deletion, binding rewrite, native variant change and protected native link
  deletion/reassignment/conflict reject.

**Remaining safety/functionality boundary:** this is not native complete-cart. Stock and
catalog readiness are not reserved; native payment accounting and cart completed-at remain
unchanged/frozen, and there is no notification outbox/accepted compensation or complete
recovery worker. Optional marker possession is not shopper authorization; production least-
privilege writer/installer roles and whole-workflow lock contention still need acceptance.
The coordinator has no authenticated HTTP activation/checkout path yet. No live merchant
can enable this release. Source gates remain false; native order materialization proves
progress of the integrated flow, not M5 completion. Sixteen ledger migrations now exist;
merchant/demo databases and running previews are unchanged.

### Initial native inventory hold (activation still closed)

The isolated admission integration now creates a published tracked variant, component mapping,
warehouse/channel link and real native stock level, then reserves against the bound native
order via `reserveAdmissionInventory` in one caller transaction. The restricted first path
requires tracked, non-backorder, integer component quantities and a server-selected eligible
warehouse. Missing catalog/location/stock data refuses rather than treating the item as
untracked. Native reservation, level counter/raw counter and append-only commitment are atomic;
late journal failure rolls them all back. Concurrent/repeated calls reconcile one deterministic
reservation identity without incrementing twice. An insufficient-stock refusal retains the
materialized order/admission for recovery, not a successful checkout.

Explicit post-schema `installInitialInventoryGuards` must run before commitments. Initial
holds cannot be deleted/changed and levels cannot be removed or reduced below committed holds;
truncate is refused while holds exist. The reservation function refuses absent/disabled guards.
These are **initial permanent hold protections**, not a fulfillment/release protocol. SQL is
pinned to the tested native schema and directly maintains native quantity/raw quantity columns;
public inventory event compatibility, legitimate release/fulfillment transitions, catalog edit
policy and production contention acceptance remain unfinished. Existing native/admin operations
may fail closed on protected stock until that lifecycle is implemented. No route or activation
uses this yet. Conservative table locks are deliberate, not a scalability claim.

Proof: combined native-schema fixture covers insufficient stock with no partial reservation,
injected failure after native writes with counter rollback, concurrent/repeated one-hold outcome,
and native reservation mutation/level reduction/truncate refusal. Payment tests (90), native
suite, typecheck and diff checks pass. This does not complete M5 or the shopper checkout journey.

### Durable preparation coordinator (not checkout completion)

`reserveQueuedNativeOrderAdmission` now combines locked native admission/freeze and an immutable
server-selected warehouse intent in the caller transaction. A failure inserting the intent rolls
back the admission and freeze too. Old low-level admission functions remain internal primitives;
they do not implicitly enqueue pre-existing admissions or choose warehouse policy.

`runCheckoutPreparation` processes one due job using row locking, SKIP LOCKED, a random lease token
and database-clock expiry. It reconciles/creates the bound native order, then reserves inventory
and atomically records `gateway.order.inventory_reserved.v1` plus the prepared state. This is a
private durable **stage fact**, not an `order.placed` event or a delivered outbox message. No email,
fulfillment, payment authorization/capture/refund/provider POST, or cart completion occurs here.
No HTTP route or scheduler invokes the new coordinator; activation remains closed.

A materialized order can survive failure or worker death between stages. Retrying uses its binding,
not another order. Native inventory failures and stage-record failures roll back inventory writes,
then record only a fixed failure code. Retries wait 30 seconds; eight claims maximum lead to review.
Expired leases are recoverable; a stale token cannot reserve stock or acknowledge another worker's
job. The final lease predicate is rechecked before committing prepared state. Lease expiry itself
never deletes an order, cancels a payment, or releases stock for already-settled money. Operations
in review have no automatic reset/compensation endpoint; merchant recovery policy is unfinished.
Native service calls are not promised a hard wall-clock timeout; leases fence later acknowledgements.

Prepared/event consistency is deferred-checked at commit, including binding and actual native
reservation identity/quantity. Preparation identity, warehouse and terminal state cannot be rewritten;
stage facts are append-only. This does not replace database-role hardening or full lifecycle guards.

Combined actual-native fixture now proves atomic enqueue failure rollback; stock failure/backoff;
late inventory and stage-fact failure rollback; stale-worker refusal without overwriting a newer
lease; expired-lease recovery with the same committed order; concurrent one-prepared/one-stage
outcome; terminal identity protection; and fabricated prepared/event state rejection. Exhausted
retry-to-review is exercised in an outer rolled-back transaction. Worker death is simulated with
expired DB lease state, not claimed as an OS-kill test. Payment tests 90/90, native integration and
workspace typecheck pass. M5 and the paid shopper checkout journey remain incomplete.


### Integrated native accounting and cart completion

The internal preparation worker now continues from its inventory stage through
`completePreparedAdmission` **in the same database transaction**. On success it returns
`phase=accounted`, not merely prepared. The immutable queue state remains named `prepared`
as the inventory-stage record; `gateway_admission_accounting` identifies the subsequent
accounting outcome. These names do not mean HTTP/shopper/production acceptance.

For a positive, already-admitted exact NOWPayments settlement, that transaction creates one
native payment and capture, authorizes the native session locally, sets collection authorized/
captured amounts and completed status, creates the native order/payment-collection link and
capture-referenced order transaction, updates paid/transaction/pending summary totals, and sets
the native cart completed timestamp. Public Medusa payment/order/cart services and the native
remote query graph read back these rows and their link. Order fulfillment status is not advanced.
This is local bookkeeping for externally settled money: **no provider authorize/capture/refund,
POST, second charge or re-decryption occurs**. It relies on the immutable settlement authority
accepted at admission; provider reversals after admission still need the unfinished reconciliation
and merchant recovery policy. No HTTP route or scheduler invokes this source yet.

The optional post-schema accounting installer layers one exact transition over the initial
freeze; it must run before admissions. Before inserting the append-only accounting intent, its
trigger verifies the original frozen native fingerprint, one initial unpaid session/collection,
one prepared bound order, no legacy completion/history conflict, no existing order financial
transaction/link and an untouched version-one order summary. It derives IDs/time and captures
only original financial collection fields and summary totals, not customer details or credentials.
A deferred checker requires every native effect plus the private paid-stage fact at commit.

For continued protection, the checker verifies exact payment/capture/order-transaction rows,
amount/raw amount pairs, paid summary and payment link; then reverses **only** the authorized
terminal cart/session/collection fields and strips the exactly verified new payment/capture.
The resulting whole native graph must hash-match the original freeze. This avoids storing
another full shopper/native graph or allowing a broad “completed carts may change” exemption.
Accounted replay validates the existing graph and returns the bound identity without incrementing
stock, creating payments or recharging. The worker checks its original DB-clock lease deadline
again after accounting, before returning from its transaction.

An injected late paid-stage insert failure now rolls back inventory commitment/reservation/counter,
prepared-stage fact/state, payment/capture, link, order transaction, summary and cart completion.
The already-materialized order and admitted settlement survive; the durable worker records its
fixed failure code/backoff and retries rather than deleting/refunding. An incomplete accounting
intent is rejected at commit. Direct helper returns are tentative until the caller commits.

Proof in the combined real-native fixture: late full-transaction rollback and retry; one account
outcome under concurrent worker ticks; concurrent/repeated accounting readback; original native
quote replay; disabled accounting guard refusal; payment/capture/transaction/summary/link mutation
and duplicate financial transaction rejection; unauthorized native refund/cart reopening refusal;
and a separate actual Medusa process reading the same accounting identity and refusing mutations.
This is not an OS-kill accounting crash test. Payment 90/90, native suite, workspace typecheck and
diff checks pass. Source migration inventory is now 19 ledger migrations (plus two merchant-security
and three gateway-settings migrations); none of this continuation is applied to the merchant DB.

Remaining M5 work: authenticated shopper ownership and HTTP integration, delivery of public order
notifications/outbox with idempotent consumers, legitimate release/fulfillment/cancel/refund and
manual review recovery, merchant activation/drain, and production role/contention/deployment
acceptance. Native refunds and reservation release currently **fail closed**, including ordinary
admin workflows that try them. The exact initial paid path is not a complete merchant lifecycle;
activation remains closed. The embedded preview-cart problem is parked separately, not declared fixed.


### Owned HTTP admission, new-cart binding and restricted receipt

`gateway_checkout_owner` holds a SHA-256 hash of a random 32-byte capability, native cart ID and
its native customer ID (or null for guest). The explicit post-schema owner installer protects
append-only ownership and cart customer identity/soft-delete; binding is allowed only for an
empty cart with no payment-collection/admission history. It is not an adoption endpoint for an
existing funded/cart-cookie-only session. Missing or disabled owner guards refuse access.

The storefront source hook generates a capability only when the **false source-gated** payment
feature is accepted/enabled and a brand-new cart has just been returned by the server. It sends
the actual new cart ID, server-held capability, bridge secret and optional customer token to
`native-owner` before adding items/issuing the cart cookies. The raw capability is then held in
an HttpOnly, same-policy owner cookie (separate preview namespace) and forwarded only in server
headers. It is never in localStorage, URLs, browser-provided actor fields or the backend journal.
Failure during binding does not issue the new cart session; an orphan empty native cart may remain.
Cart creation/binding are not falsely claimed as one native database transaction. Logout expires
both the active cart and owner cookies. No existing merchant/demo cart is silently adopted.

`native-complete` accepts exactly `cart_id` from the trusted storefront bridge. It also requires
the owner capability and, for a customer-bound cart, the same actor populated by Medusa's native
customer-auth middleware. A guest capability is not sufficient for a customer cart; a body/header
claim of customer identity is ignored/rejected. The bridge secret alone is not an owner proof.
The command checks ownership before reading provider configuration/performing provider I/O;
reconstructs canonical native totals, session and quote fingerprints itself; uses the versioned
vault GET verifier; then rechecks ownership while reserving admission/freeze/work intent together.
Concurrent requests reconcile the winning journal, not another order/create or customer total.
Requests only queue work. A source-gated minute job invokes one existing durable worker tick;
PostgreSQL claims coordinate workers. The job does not dispatch public order events or fulfill.

`native-status` never performs provider I/O. After ownership validation it reads admission/job
state and exact accounting, then retrieves the real native order through the public module API.
Only display number, validated amounts/currency and the existing bounded item/totals summary
are returned. Raw order/cart IDs, names/address/email, capability, credential and provider data
are excluded. Responses are private/no-store; missing/incorrect owner proof returns the same
unavailable result rather than revealing whether an order exists. Configuration/dependency errors
have fixed outputs. The legacy `/complete` and `/status` URLs are now aliases to these routes,
not the old `completeCartWorkflow` dispatch path. The legacy handoff is also ownership-gated.

Proof: the combined fixture binds a real new native cart, POSTs concurrent authorized admission
commands over loopback HTTP, executes the real native worker, and POSTs status/replay to receive
its actual $22 order receipt without additional provider reads. It verifies wrong bridge/proof,
unknown cart, extra amount/order/actor fields, actor header spoof, customer-bound proof mismatch,
wrong-owner rebinding, nonempty-cart rebinding, immutable owner history and disabled guards.
The fixture's HTTP adapter uses the actual container/handler and real database but does not boot
Medusa's HTTP middleware/JWT stack. Authenticated customer ownership is tested against real native
customer/cart rows with trusted actor inputs, **not** claimed as a full customer JWT login proof.
Release-closed route/alias/job tests ensure no dependency or provider is touched. Payment tests
92/92, native suite, workspace typecheck and storefront release-policy test pass.

All gates remain false. Before cutover still required: vault-backed invoice issuance/configuration
and drain, native cart read/write ownership policy, safe guest-to-customer transfer/recovery,
full Medusa middleware/customer-token/Next cookie acceptance, public event delivery, legitimate
fulfillment/refund/cancel/review recovery and deployment/role/contention acceptance. In particular,
knowing a native Medusa cart ID may still reach ordinary native cart endpoints; the new owner proof
protects payment/admission/receipt routes and is **not** a claim that every native cart endpoint has
been replaced. Existing-customer/guest merges are currently refused by the immutable binding until
a deliberate transfer policy is implemented. Nothing in this continuation activates payment.

## Vault invoice configuration and conservative drain foundation

`createVersionedInvoice` is an internal building block, **not** a wired replacement for
the legacy handoff workflow. It serializes on the connection, reserves an append-only
per-session configuration before POST, decrypts the selected immutable merchant API-key
version, and uses the existing unique invoice-attempt journal/shared lock. An uncertain
POST still becomes review, never a blind retry. Retries use the stored callbacks,
account/currency policy and per-session encrypted signing secret, not changed env values.
The new vault AAD field additionally authenticates the exact invoice session; existing
API-key/IPN ciphertext remains compatible. No secrets are returned by shopper receipts.

Owned submission now requires this pinned configuration; unbound legacy sessions fail
closed rather than falling back to current env credentials. The lower-level settlement
reader retains enabled-only legacy test compatibility, not a legacy shopper admission path.
Final admission verifies the pinned amount/account/request digest and connection version.

Internal `changeInvoiceDrain` (no public route) starts draining under the same connection
row lock used by reservation. Only previously pinned invoices at the immediately preceding
revision can continue settlement; stale pre-drain evidence fails version revalidation.
New reservations are rejected. Drain finish requires accounting markers for **every**
pinned obligation on that credential version, including reservations interrupted before
POST. Thus failed/expired/uncertain invoices conservatively block disabling pending future
manual reconciliation; no timeout is treated as proof that an invoice cannot be paid.
After finish, draft credential replacement can use the existing disabled-state commands;
no live activation, rotation UI, or legacy-invoice migration is implemented here.

Migration `20261217170100` adds append-only invoice configuration/drain audit history and
refuses downgrade with history. Source migrations: **21 ledger + 2 merchantSecurity +
3 gatewaySettings**; tested only on disposable PostgreSQL. Native fixture asserts concurrent
mock issuance = one POST, vault key use, config-drift replay, ciphertext confidentiality,
immutable history, draining settlement/receipt, blocked new issuance, and unresolved drain
refusal. Legacy handoff/native session creation and release authorization remain blockers.
