/** Pinned native schema expectations, NOT a claim of installed write fencing. */
export const checkoutPersistenceColumns: Record<string, readonly string[]> = {
  cart: [
    "id",
    "currency_code",
    "region_id",
    "customer_id",
    "shipping_address_id",
    "billing_address_id",
    "completed_at",
    "deleted_at",
  ],
  cart_address: ["id", "country_code", "deleted_at"],
  cart_line_item: [
    "id",
    "cart_id",
    "quantity",
    "unit_price",
    "raw_unit_price",
    "deleted_at",
  ],
  cart_line_item_adjustment: ["id", "item_id", "amount", "deleted_at"],
  cart_line_item_tax_line: ["id", "item_id", "rate", "deleted_at"],
  cart_shipping_method: ["id", "cart_id", "amount", "raw_amount", "deleted_at"],
  cart_shipping_method_adjustment: [
    "id",
    "shipping_method_id",
    "amount",
    "deleted_at",
  ],
  cart_shipping_method_tax_line: [
    "id",
    "shipping_method_id",
    "rate",
    "deleted_at",
  ],
  credit_line: ["id", "cart_id", "amount", "raw_amount", "deleted_at"],
  cart_payment_collection: [
    "id",
    "cart_id",
    "payment_collection_id",
    "deleted_at",
  ],
  payment_collection: [
    "id",
    "currency_code",
    "amount",
    "raw_amount",
    "deleted_at",
  ],
  payment_session: [
    "id",
    "payment_collection_id",
    "provider_id",
    "currency_code",
    "amount",
    "raw_amount",
    "status",
    "data",
    "deleted_at",
  ],
  payment: [
    "id",
    "payment_collection_id",
    "payment_session_id",
    "currency_code",
    "amount",
    "deleted_at",
  ],
  order_cart: ["id", "cart_id", "order_id", "deleted_at"],
  gateway_checkout: [
    "id",
    "cart_id",
    "snapshot_hash",
    "pricing_snapshot_hash",
    "session_id",
    "state",
    "deleted_at",
  ],
  gateway_completion: [
    "id",
    "cart_id",
    "session_id",
    "order_id",
    "workflow_id",
    "state",
    "deleted_at",
  ],
};
export type SchemaColumn = { table: string; column: string };
export type SchemaIndex = {
  table: string;
  columns: string[];
  unique: boolean;
  valid: boolean;
  immediate: boolean;
  partial: boolean;
  expression: boolean;
};
/** Composite, partial, expression, deferred or invalid indexes cannot prove all-history one-cart identity. */
export function allHistorySingleColumnUnique(
  indexes: SchemaIndex[],
  table: string,
  column: string,
) {
  return indexes.some(
    (i) =>
      i.table === table &&
      i.unique &&
      i.valid &&
      i.immediate &&
      !i.partial &&
      !i.expression &&
      i.columns.length === 1 &&
      i.columns[0] === column,
  );
}
export function checkoutPersistenceReport(
  columns: SchemaColumn[],
  indexes: SchemaIndex[],
) {
  const missing = Object.entries(checkoutPersistenceColumns).flatMap(
    ([table, expected]) =>
      expected
        .filter(
          (column) =>
            !columns.some((c) => c.table === table && c.column === column),
        )
        .map((column) => ({ table, column })),
  );
  return {
    read_only: true,
    schema_contract_version: 1,
    base_schema_compatible: missing.length === 0,
    missing,
    all_history_unique: {
      native_order_per_cart: allHistorySingleColumnUnique(
        indexes,
        "order_cart",
        "cart_id",
      ),
      completion_per_cart: allHistorySingleColumnUnique(
        indexes,
        "gateway_completion",
        "cart_id",
      ),
      completion_per_session: allHistorySingleColumnUnique(
        indexes,
        "gateway_completion",
        "session_id",
      ),
      completion_per_workflow: allHistorySingleColumnUnique(
        indexes,
        "gateway_completion",
        "workflow_id",
      ),
    },
    // Column/index discovery is not enforcement installation or workflow acceptance.
    mutation_fencing_verified: false,
    immutable_quote_consumption_verified: false,
    compensation_policy_verified: false,
    activation_allowed: false,
  };
}
