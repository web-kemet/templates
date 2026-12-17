import { createHash, timingSafeEqual } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";

export type CheckoutOwnerProof = Readonly<{
  capability: string;
  customerId: string | null;
}>;
export class CheckoutOwnerUnavailable extends Error {
  constructor() {
    super("Checkout unavailable");
  }
}
const unavailable = (): never => {
  throw new CheckoutOwnerUnavailable();
};
function capabilityHash(value: string) {
  if (typeof value !== "string" || !/^[a-f0-9]{64}$/.test(value)) unavailable();
  return createHash("sha256")
    .update(`checkout-owner-v1:${value}`)
    .digest("hex");
}
function validate(
  trx: Knex.Transaction,
  cartId: string,
  proof: CheckoutOwnerProof,
) {
  if (
    trx?.isTransaction !== true ||
    !/^cart_[A-Za-z0-9]+$/.test(cartId) ||
    !proof ||
    (proof.customerId !== null && !/^cus_[A-Za-z0-9]+$/.test(proof.customerId))
  )
    unavailable();
  return capabilityHash(proof.capability);
}

async function requireOwnerGuards(trx: Knex.Transaction) {
  const result = await trx.raw(
    `select count(*)::integer as n from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace ns on ns.oid=c.relnamespace where ns.nspname=current_schema() and t.tgenabled='O' and ((c.relname='gateway_checkout_owner' and t.tgname in ('gateway_checkout_owner_immutable','gateway_checkout_owner_no_truncate','gateway_checkout_owner_capture')) or (c.relname='cart' and t.tgname='gateway_checkout_owner_cart_guard'))`,
  );
  if (result.rows[0]?.n !== 4) unavailable();
}

/** Source-internal: call ONLY with the newly created server-returned empty cart, never a browser cart ID. */
export async function bindNewCheckoutOwner(
  trx: Knex.Transaction,
  cartId: string,
  proof: CheckoutOwnerProof,
) {
  const hash = validate(trx, cartId, proof);
  await requireOwnerGuards(trx);
  await trx.raw(
    "lock table cart,cart_line_item,cart_payment_collection in share mode",
  );
  const cart = await trx("cart")
    .where({ id: cartId })
    .whereNull("deleted_at")
    .first();
  if (
    !cart ||
    cart.completed_at ||
    (cart.customer_id ?? null) !== proof.customerId ||
    (await trx("cart_line_item").where({ cart_id: cartId }).first()) ||
    (await trx("cart_payment_collection").where({ cart_id: cartId }).first()) ||
    (await trx("gateway_order_admission").where({ cart_id: cartId }).first())
  )
    unavailable();
  const existing = await trx("gateway_checkout_owner")
    .where({ cart_id: cartId })
    .first();
  if (existing) {
    await assertCheckoutOwner(trx, cartId, proof);
    return;
  }
  await trx("gateway_checkout_owner").insert({
    cart_id: cartId,
    capability_hash: hash,
    customer_id: proof.customerId,
  });
}

/** Proof is server-read HttpOnly capability + native-authenticated actor, never body actor claims. */
export async function assertCheckoutOwner(
  trx: Knex.Transaction,
  cartId: string,
  proof: CheckoutOwnerProof,
) {
  const hash = validate(trx, cartId, proof);
  await requireOwnerGuards(trx);
  const isolation = await trx.raw(
    "select current_setting('transaction_isolation') as isolation",
  );
  if (isolation.rows[0]?.isolation !== "read committed") unavailable();
  // Same table lock as native cart capture; no row-lock-before-table-upgrade inversion.
  await trx.raw("lock table cart in share mode");
  const owner = await trx("gateway_checkout_owner")
    .where({ cart_id: cartId })
    .first();
  const cart = await trx("cart")
    .where({ id: cartId })
    .whereNull("deleted_at")
    .first();
  if (
    !owner ||
    !cart ||
    owner.customer_id !== proof.customerId ||
    (cart.customer_id ?? null) !== proof.customerId ||
    typeof owner.capability_hash !== "string" ||
    !/^[a-f0-9]{64}$/.test(owner.capability_hash) ||
    !timingSafeEqual(
      Buffer.from(hash, "hex"),
      Buffer.from(owner.capability_hash, "hex"),
    )
  )
    unavailable();
}

/** Explicit post-native-schema; binding cannot be attached to a non-empty/existing payment cart. */
export async function installCheckoutOwnerGuards(trx: Knex.Transaction) {
  if (trx?.isTransaction !== true)
    throw Error("Owner guards require transaction");
  await trx.raw(
    "lock table cart,cart_line_item,cart_payment_collection,gateway_checkout_owner in access exclusive mode",
  );
  if (await trx("gateway_checkout_owner").first())
    throw Error("Install owner guards before binding");
  await trx.raw(`
    alter table gateway_checkout_owner add constraint gateway_checkout_owner_native_fk foreign key(cart_id) references cart(id) on delete restrict;
    create function gateway_checkout_owner_capture() returns trigger language plpgsql as $$
    begin
      if current_setting('transaction_isolation')<>'read committed' then raise exception 'Checkout ownership isolation unsupported'; end if;
      lock table cart,cart_line_item,cart_payment_collection in share mode;
      if not exists(select 1 from cart c where c.id=NEW.cart_id and c.deleted_at is null and c.completed_at is null and c.customer_id is not distinct from NEW.customer_id)
        or exists(select 1 from cart_line_item where cart_id=NEW.cart_id)
        or exists(select 1 from cart_payment_collection where cart_id=NEW.cart_id)
        or exists(select 1 from gateway_order_admission where cart_id=NEW.cart_id)
        then raise exception 'Checkout owner binding unavailable'; end if;
      return NEW;
    end $$;
    create trigger gateway_checkout_owner_capture before insert on gateway_checkout_owner for each row execute function gateway_checkout_owner_capture();
    create function gateway_checkout_owner_cart_guard() returns trigger language plpgsql as $$
    begin
      if exists(select 1 from gateway_checkout_owner where cart_id=OLD.id) and
        (NEW.id is distinct from OLD.id or NEW.customer_id is distinct from OLD.customer_id or NEW.deleted_at is not null)
        then raise exception 'Checkout owner cart identity protected'; end if;
      return NEW;
    end $$;
    create trigger gateway_checkout_owner_cart_guard before update on cart for each row execute function gateway_checkout_owner_cart_guard();
  `);
}
