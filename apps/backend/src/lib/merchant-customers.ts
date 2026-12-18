import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { decimal } from "./merchant-reports";
export const CUSTOMER_PAGE_SIZE = 25,
  CUSTOMER_ORDER_PAGE_SIZE = 20,
  CUSTOMER_MAX_OFFSET = 10000;
const dbFor = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
export function customerMerchantActor(actor: unknown) {
  if (typeof actor !== "string" || !/^user_[A-Za-z0-9]+$/.test(actor))
    throw Error("Merchant required");
  return actor;
}
export function customerId(id: unknown) {
  if (typeof id !== "string" || !/^cus_[A-Za-z0-9]{1,100}$/.test(id))
    throw Error("Customer unavailable");
  return id;
}
function offset(value: unknown, size: number) {
  if (value === undefined) return 0;
  if (
    typeof value !== "string" ||
    !/^\d{1,5}$/.test(value) ||
    Number(value) > CUSTOMER_MAX_OFFSET ||
    Number(value) % size !== 0
  )
    throw Error("Invalid page");
  return Number(value);
}
export function customerListQuery(raw: Record<string, unknown>) {
  if (Object.keys(raw).some((k) => !["q", "account", "offset"].includes(k)))
    throw Error("Invalid filters");
  const q = raw.q === undefined ? "" : raw.q;
  if (
    typeof q !== "string" ||
    q.length > 80 ||
    /[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/.test(q)
  )
    throw Error("Invalid search");
  const account = raw.account === undefined ? "all" : raw.account;
  if (!["all", "registered", "guest"].includes(account as string))
    throw Error("Invalid filter");
  return {
    q: q.trim().normalize("NFC"),
    account: account as "all" | "registered" | "guest",
    offset: offset(raw.offset, CUSTOMER_PAGE_SIZE),
  };
}
export function customerDetailQuery(raw: Record<string, unknown>) {
  if (
    Object.keys(raw).some(
      (k) => !["address_offset", "order_offset"].includes(k),
    )
  )
    throw Error("Invalid filters");
  return {
    address_offset: offset(raw.address_offset, CUSTOMER_PAGE_SIZE),
    order_offset: offset(raw.order_offset, CUSTOMER_ORDER_PAGE_SIZE),
  };
}
export function customerSearchPattern(q: string) {
  return (
    "%" +
    q
      .normalize("NFC")
      .replace(/[İı]/g, "i")
      .toLowerCase()
      .replace(/[\\%_]/g, "\\$&") +
    "%"
  );
}
export const customerFields = {
  first_name: 200,
  last_name: 200,
  company_name: 200,
  email: 320,
  phone: 80,
};
export const addressFields = {
  address_name: 100,
  first_name: 200,
  last_name: 200,
  company: 200,
  address_1: 300,
  address_2: 300,
  city: 200,
  province: 200,
  postal_code: 40,
  country_code: 8,
  phone: 80,
};
function selected(db: Knex, fields: Record<string, number>) {
  return Object.entries(fields).map(([key, max]) =>
    db.raw("left(??, ?) as ??", [key, max + 1, key]),
  );
}
export function displayRecord(
  row: Record<string, unknown>,
  fields: Record<string, number>,
) {
  let shortened = false;
  const values: Record<string, string | null> = {};
  for (const [key, max] of Object.entries(fields)) {
    const raw = row[key];
    if (raw !== null && raw !== undefined && typeof raw !== "string")
      throw Error("Invalid customer record");
    const value =
      typeof raw === "string"
        ? raw.replace(
            /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g,
            "",
          )
        : null;
    if (value !== null && (value !== raw || [...value].length > max))
      shortened = true;
    values[key] = value === null ? null : [...value].slice(0, max).join("");
  }
  return { ...values, display_shortened: shortened };
}
function customerView(row: Record<string, unknown>) {
  return {
    id: row.id,
    has_account: row.has_account,
    created_at: row.created_at,
    updated_at: row.updated_at,
    ...displayRecord(row, customerFields),
  };
}
export function customerOrderView(row: Record<string, unknown>) {
  let accounting: Record<string, string> | null = null;
  try {
    if (
      !row.summary_id ||
      typeof row.currency_code !== "string" ||
      !/^[a-z]{3}$/.test(row.currency_code)
    )
      throw Error();
    accounting = {};
    for (const key of ["current_order_total", "paid_total", "refunded_total"])
      accounting[key] = decimal(row[key]);
  } catch {
    accounting = null;
  }
  return {
    id: row.id,
    display_id: row.display_id,
    status: row.status,
    created_at: row.created_at,
    currency_code: row.currency_code,
    accounting,
  };
}
function countValue(row: Record<string, unknown> | undefined) {
  const value = String(row?.n);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))
    throw Error("Invalid native count");
  return Number(value);
}
/** Read-only native records, explicit projections, no email-based order matching and no arbitrary native DTO passthrough. */
export async function listMerchantCustomers(
  scope: MedusaContainer,
  actor: string,
  raw: Record<string, unknown>,
) {
  customerMerchantActor(actor);
  const filters = customerListQuery(raw),
    db = dbFor(scope);
  return db.transaction(async (trx) => {
    await trx.raw("set transaction isolation level repeatable read, read only");
    await trx.raw("set local statement_timeout = '2000ms'");
    const base = () => {
      const q = trx("customer").whereNull("deleted_at");
      if (filters.account !== "all")
        q.where("has_account", filters.account === "registered");
      if (filters.q)
        q.whereRaw(
          "lower(translate(concat_ws(' ',first_name,last_name,company_name,email),'ÇĞİÖŞÜı','çğiöşüi')) like ? escape '\\'",
          [customerSearchPattern(filters.q)],
        );
      return q;
    };
    const total = await base().count("* as n").first();
    const rows = await base()
      .select(
        "id",
        "has_account",
        "created_at",
        "updated_at",
        ...selected(trx, customerFields),
      )
      .orderBy("created_at", "desc")
      .orderBy("id")
      .offset(filters.offset)
      .limit(CUSTOMER_PAGE_SIZE);
    return {
      customers: rows.map(customerView),
      count: countValue(total),
      offset: filters.offset,
      limit: CUSTOMER_PAGE_SIZE,
      filters,
    };
  });
}
export async function readMerchantCustomer(
  scope: MedusaContainer,
  actor: string,
  id: unknown,
  raw: Record<string, unknown>,
) {
  customerMerchantActor(actor);
  const target = customerId(id),
    paging = customerDetailQuery(raw),
    db = dbFor(scope);
  return db.transaction(async (trx) => {
    await trx.raw("set transaction isolation level repeatable read, read only");
    await trx.raw("set local statement_timeout = '2000ms'");
    const customer = await trx("customer")
      .where({ id: target })
      .whereNull("deleted_at")
      .select(
        "id",
        "has_account",
        "created_at",
        "updated_at",
        ...selected(trx, customerFields),
      )
      .first();
    if (!customer) throw Error("Customer unavailable");
    const addresses = () =>
      trx("customer_address")
        .where({ customer_id: target })
        .whereNull("deleted_at");
    const addressTotal = await addresses().count("* as n").first();
    const rows = await addresses()
      .select(
        "id",
        "is_default_shipping",
        "is_default_billing",
        ...selected(trx, addressFields),
      )
      .orderBy("created_at", "desc")
      .orderBy("id")
      .offset(paging.address_offset)
      .limit(CUSTOMER_PAGE_SIZE);
    const orders = () =>
      trx("order as o")
        .where("o.customer_id", target)
        .whereNull("o.deleted_at")
        .where("o.is_draft_order", false);
    const orderTotal = await orders().count("* as n").first();
    const orderRows = await orders()
      .leftJoin("order_summary as s", function () {
        this.on("s.order_id", "=", "o.id")
          .andOn("s.version", "=", "o.version")
          .andOnNull("s.deleted_at")
          .andOn(
            trx.raw(
              "(select count(*) from order_summary x where x.order_id=o.id and x.version=o.version and x.deleted_at is null)=1",
            ),
          );
      })
      .select(
        "o.id",
        "o.display_id",
        "o.status",
        "o.created_at",
        "o.currency_code",
        "s.id as summary_id",
        ...["current_order_total", "paid_total", "refunded_total"].map((key) =>
          trx.raw("coalesce(s.totals->?->>'value',s.totals->>?) as ??", [
            "raw_" + key,
            key,
            key,
          ]),
        ),
      )
      .orderBy("o.created_at", "desc")
      .orderBy("o.id")
      .offset(paging.order_offset)
      .limit(CUSTOMER_ORDER_PAGE_SIZE);
    if (new Set(orderRows.map((r) => r.id)).size !== orderRows.length)
      throw Error("Ambiguous order summaries");
    return {
      customer: customerView(customer),
      addresses: {
        items: rows.map((r) => ({
          id: r.id,
          is_default_shipping: r.is_default_shipping,
          is_default_billing: r.is_default_billing,
          ...displayRecord(r, addressFields),
        })),
        count: countValue(addressTotal),
        offset: paging.address_offset,
        limit: CUSTOMER_PAGE_SIZE,
      },
      orders: {
        items: orderRows.map(customerOrderView),
        count: countValue(orderTotal),
        offset: paging.order_offset,
        limit: CUSTOMER_ORDER_PAGE_SIZE,
      },
    };
  });
}
