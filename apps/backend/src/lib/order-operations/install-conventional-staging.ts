import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { installNativeAdmissionOrderGuards } from "../checkout-persistence/native-order-guards";
import { installInitialAdmissionFreezeGuards } from "../checkout-persistence/native-freeze";
import { installInitialInventoryGuards } from "../checkout-persistence/native-inventory-guards";
import { installNativeAccountingGuards } from "../checkout-persistence/native-accounting-guards";
import { installCheckoutOwnerGuards } from "../checkout-persistence/checkout-owner";
import { installManualDispatchGuards } from "./manual-dispatch-guards";
import { installDeliveryGuards } from "./delivery-guards";
import { installPartialDispatchGuards } from "./partial-dispatch-guards";
import { installOrderReviewGuards } from "./review-guards";
import { installRefundGuards } from "./refund-guards";
import { installConventionalShippingGuards } from "./conventional-shipping-guards";
import { installPartialRefundGuards } from "./partial-refund-install";
import { installRegionalPartialRefundGuards } from "./regional-partial-refund-install";
/** Fresh, offline, fully migrated Medusa 2.23.2 only. Reuses existing guards atomically; never an upgrade/reinstall. */
export async function installConventionalStaging(db: Knex) {
  await db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='30s';select pg_advisory_xact_lock(76124101)",
    );
    const empty = [
      "cart",
      "order",
      "payment_collection",
      "payment_session",
      "payment",
      "capture",
      "refund",
      "gateway_checkout_owner",
      "gateway_order_admission",
      "gateway_attempt",
      "merchant_payment_session",
      "merchant_shipping_install",
      "merchant_order_review_install",
      "merchant_partial_refund_install",
      "merchant_regional_partial_refund_install",
      "merchant_return_restock_install",
    ];
    await trx.raw(
      `lock table ${empty.map((t) => `"${t}"`).join(",")} in access exclusive mode`,
    );
    for (const table of empty)
      if (await trx(table).first())
        throw Error(
          "Fresh offline staging without checkout/payment/order/install history required",
        );
    await installNativeAdmissionOrderGuards(trx);
    await installInitialAdmissionFreezeGuards(trx);
    await installInitialInventoryGuards(trx);
    await installNativeAccountingGuards(trx);
    await installCheckoutOwnerGuards(trx);
    await installManualDispatchGuards(trx);
    await installDeliveryGuards(trx);
    await installPartialDispatchGuards(trx);
    await installOrderReviewGuards(trx);
    await installRefundGuards(trx);
    await installConventionalShippingGuards(trx);
    await installPartialRefundGuards(trx);
    await installRegionalPartialRefundGuards(trx);
    const guards = await trx.raw(
      "select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname in ('merchant_return_stock_check','merchant_return_stock_guard','merchant_return_inventory_truncate','merchant_return_restock_begin')",
    );
    if (guards.rows[0].n !== 6) throw Error("Active restock guards required");
    await trx("merchant_return_restock_install").insert({ version: 1 });
  });
}
