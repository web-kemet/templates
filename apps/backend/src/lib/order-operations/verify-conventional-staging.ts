import type { Knex } from "@medusajs/framework/mikro-orm/knex";
/** Read-only installation presence check, not a substitute for offline rollout/provider acceptance. */
export async function verifyConventionalStaging(db: Knex) {
  for (const table of [
    "merchant_shipping_install",
    "merchant_order_review_install",
    "merchant_partial_refund_install",
    "merchant_regional_partial_refund_install",
    "merchant_return_restock_install",
  ]) {
    const rows = await db(table).select("version");
    if (rows.length !== 1 || Number(rows[0].version) !== 1)
      throw Error("Conventional staging installation incomplete");
  }
  for (const [names, count] of [
    [
      [
        "gateway_checkout_owner_immutable",
        "gateway_checkout_owner_no_truncate",
        "gateway_checkout_owner_capture",
        "gateway_checkout_owner_cart_guard",
      ],
      4,
    ],
    [["gateway_partial_dispatch_check", "gateway_refund_effect_check"], 25],
    [["gateway_delivery_check"], 5],
    [
      [
        "merchant_return_stock_check",
        "merchant_return_stock_guard",
        "merchant_return_inventory_truncate",
        "merchant_return_restock_begin",
      ],
      6,
    ],
  ] as const) {
    const rows = await db("pg_trigger as t")
      .join("pg_class as c", "c.oid", "t.tgrelid")
      .join("pg_namespace as n", "n.oid", "c.relnamespace")
      .whereRaw(
        "n.nspname=current_schema() and not t.tgisinternal and t.tgenabled='O'",
      )
      .whereIn("t.tgname", [...names])
      .count("* as total")
      .first();
    if (Number(rows?.total) !== count)
      throw Error("Conventional staging guards missing or disabled");
  }
}
