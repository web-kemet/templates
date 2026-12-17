import { pinnedInvoiceOptions } from "./invoice-configuration";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { assertCheckoutOwner, type CheckoutOwnerProof } from "./checkout-owner";
import { captureNativeCartQuote } from "./capture-native-cart";
import { readVersionedAdmissionSettlement } from "./versioned-settlement";
import { reserveQueuedNativeOrderAdmission } from "./prepare-checkout";
import { checkoutSnapshot } from "../checkout-snapshot";
import { checkoutPricingFingerprint } from "../checkout-pricing";
import {
  orderDisplayAmount,
  orderDisplayId,
  orderSummaryDetails,
} from "../order-summary";

export type AdmissionInstallationOptions = Parameters<
  typeof readVersionedAdmissionSettlement
>[1];
/** Server config, no API key fallback. Vault-selected API key is resolved by settlement read. */
export function admissionInstallationOptions(
  env: NodeJS.ProcessEnv = process.env,
): AdmissionInstallationOptions {
  const required = (key: string) => {
    const value = env[key];
    if (!value) throw Error("Checkout installation unavailable");
    return value;
  };
  return {
    accountHash: required("NOWPAYMENTS_ACCOUNT_HASH"),
    bindingSecret: required("NOWPAYMENTS_BINDING_SECRET"),
    ipnCallbackUrl: required("NOWPAYMENTS_IPN_URL"),
    successUrl: required("NOWPAYMENTS_SUCCESS_URL"),
    cancelUrl: required("NOWPAYMENTS_CANCEL_URL"),
    payCurrency: required("NOWPAYMENTS_PAY_CURRENCY"),
    fiatCurrencies: required("NOWPAYMENTS_FIAT_CURRENCIES")
      .split(",")
      .map((v) => v.trim()),
  };
}

/** Authorize BEFORE revealing whether admission/order exists. No raw IDs, PII or secrets in receipt. */
export async function ownedCheckoutStatus(
  scope: MedusaContainer,
  cartId: string,
  proof: CheckoutOwnerProof,
) {
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    await assertCheckoutOwner(trx, cartId, proof);
    const admission = await trx("gateway_order_admission")
      .where({ cart_id: cartId })
      .first();
    if (!admission) return { status: "pending" as const };
    const job = await trx("gateway_checkout_preparation")
      .where({ admission_id: admission.id })
      .first();
    if (!job || job.state === "review") return { status: "review" as const };
    const accounting = await trx("gateway_admission_accounting")
      .where({ admission_id: admission.id })
      .first();
    if (!accounting) return { status: "pending" as const };
    await trx.raw("select gateway_assert_admission_accounting(?)", [
      admission.id,
    ]);
    const service = scope.resolve<
      import("@medusajs/framework/types").IOrderModuleService
    >(Modules.ORDER);
    const native = await service.retrieveOrder(accounting.order_id, {
      relations: [
        "summary",
        "items",
        "items.tax_lines",
        "items.adjustments",
        "shipping_methods",
        "shipping_methods.tax_lines",
        "shipping_methods.adjustments",
        "credit_lines",
      ],
    });
    const order = JSON.parse(JSON.stringify(native));
    const displayId = orderDisplayId(order.display_id),
      total = orderDisplayAmount(order.total);
    if (
      displayId === null ||
      total === null ||
      !/^[a-z]{3}$/.test(order.currency_code)
    )
      throw Error("Checkout receipt unavailable");
    return {
      status: "order" as const,
      order: {
        display_id: displayId,
        total,
        currency_code: order.currency_code,
        details: orderSummaryDetails(order),
      },
    };
  });
}

/**
 * Internal server command: config/warehouse/actor are not supplied by a shopper body.
 * Reconstruct all quote/session identity from native rows, auth before provider GET,
 * then re-authorize under admission locks. HTTP only queues; worker performs native effects.
 */
export async function submitOwnedCheckout(
  scope: MedusaContainer,
  cartId: string,
  proof: CheckoutOwnerProof,
  _options: AdmissionInstallationOptions | undefined,
  locationId: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  // Clone opaque proof before awaits so an internal caller cannot change identity mid-read.
  const owner = Object.freeze({ ...proof });
  const initial = await db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    await assertCheckoutOwner(trx, cartId, owner);
    if (await trx("gateway_order_admission").where({ cart_id: cartId }).first())
      return null;
    const captured = await captureNativeCartQuote(trx, cartId);
    await trx.raw(
      "lock table cart_payment_collection,payment_session in share mode",
    );
    const sessions = await trx("cart_payment_collection as l")
      .join(
        "payment_session as s",
        "s.payment_collection_id",
        "l.payment_collection_id",
      )
      .where({ "l.cart_id": cartId })
      .whereNull("l.deleted_at")
      .whereNull("s.deleted_at")
      .select("s.*");
    if (sessions.length !== 1)
      throw Error("Checkout native session unavailable");
    if (!captured.quote.header.currency_code || !captured.quote.totals.total)
      throw Error("Checkout quote unavailable");
    const session = sessions[0];
    const pinned = await pinnedInvoiceOptions(trx, session.id, env);
    const context = {
      installation_id: env.PAYMENT_INSTALLATION_ID || "",
      cart_id: cartId,
      session_id: session.id,
      provider_id: session.provider_id,
      quote_hash: captured.quote_hash,
      snapshot_hash: checkoutSnapshot(captured.cart),
      pricing_snapshot_hash: checkoutPricingFingerprint(captured.cart),
      account_hash: pinned.options.accountHash,
      amount: captured.quote.totals.total,
      currency: captured.quote.header.currency_code,
    };
    return {
      context,
      data: JSON.parse(JSON.stringify(session.data)),
      options: pinned.options,
    };
  });
  if (!initial) return ownedCheckoutStatus(scope, cartId, owner);
  const read = await readVersionedAdmissionSettlement(
    scope,
    initial.options,
    {
      data: initial.data,
      session_id: initial.context.session_id,
      amount: initial.context.amount,
      currency_code: initial.context.currency,
      quote_hash: initial.context.quote_hash,
    },
    env,
  );
  if (read.status !== "verified") return { status: read.status };
  try {
    await db.transaction(async (trx) => {
      await trx.raw(
        "set local lock_timeout='5s';set local statement_timeout='15s'",
      );
      await assertCheckoutOwner(trx, cartId, owner);
      await reserveQueuedNativeOrderAdmission(
        trx,
        initial.context,
        read.evidence,
        locationId,
      );
    });
  } catch (error) {
    if ((error as { code?: string }).code !== "23505") throw error;
    // A duplicate is not permission to create again; require this cart's actual winner.
    const winner = await db("gateway_order_admission")
      .where({ cart_id: cartId })
      .first();
    if (!winner) throw error;
  }
  return ownedCheckoutStatus(scope, cartId, owner);
}
