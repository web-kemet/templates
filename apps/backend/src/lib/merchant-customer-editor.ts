import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  updateCustomersWorkflow,
  createCustomerAddressesWorkflow,
  updateCustomerAddressesWorkflow,
  deleteCustomerAddressesWorkflow,
} from "@medusajs/medusa/core-flows";
import {
  customerMerchantActor,
  customerId,
  customerFields,
  addressFields,
  displayRecord,
} from "./merchant-customers";
export const CUSTOMER_EDIT_ADDRESS_LIMIT = 100;
export class CustomerEditError extends Error {
  constructor(public status: number) {
    super("Customer edit unavailable");
  }
}
function fail(status = 400): never {
  throw new CustomerEditError(status);
}
export function customerAddressId(raw: unknown) {
  if (typeof raw !== "string" || !/^cuaddr_[A-Za-z0-9]{1,100}$/.test(raw))
    fail();
  return raw;
}
const profileFields = {
  first_name: 200,
  last_name: 200,
  company_name: 200,
  phone: 80,
};
function fields(
  raw: Record<string, unknown>,
  limits: Record<string, number>,
  required: string[] = [],
) {
  const out: Record<string, string> = {};
  for (const [key, max] of Object.entries(limits)) {
    const v = raw[key];
    if (
      typeof v !== "string" ||
      v.length > max ||
      /[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/.test(v)
    )
      fail();
    const clean = v.trim().normalize("NFC");
    if (required.includes(key) && !clean) fail();
    out[key] = clean;
  }
  return out;
}
export function customerEditCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) fail();
  const b = raw as Record<string, unknown>,
    operation = b.operation;
  if (
    !["profile", "address_create", "address_update", "address_delete"].includes(
      String(operation),
    )
  )
    fail();
  const allowed = [
    "operation",
    "revision",
    "confirm",
    ...(operation === "profile"
      ? Object.keys(profileFields)
      : operation === "address_delete"
        ? ["address_id", "confirm_address_id"]
        : ["address_id", ...Object.keys(addressFields)]),
  ];
  if (
    Object.keys(b).some((k) => !allowed.includes(k)) ||
    b.confirm !== true ||
    typeof b.revision !== "string" ||
    !/^[a-f0-9]{64}$/.test(b.revision)
  )
    fail();
  if (operation === "profile")
    return {
      operation,
      revision: b.revision,
      values: fields(b, profileFields),
    };
  const id =
    operation === "address_create"
      ? b.address_id === undefined
        ? ""
        : fail()
      : customerAddressId(b.address_id);
  if (operation === "address_delete") {
    if (b.confirm_address_id !== id) fail();
    return { operation, revision: b.revision, address_id: id };
  }
  const values = fields(b, addressFields, [
    "first_name",
    "address_1",
    "city",
    "country_code",
  ]);
  values.country_code = values.country_code.toLowerCase();
  if (!/^[a-z]{2}$/.test(values.country_code)) fail();
  return { operation, revision: b.revision, address_id: id, values };
}
function selected(db: Knex, fields: Record<string, number>) {
  return Object.entries(fields).map(([key, max]) =>
    db.raw("left(??,?) as ??", [key, max + 1, key]),
  );
}
async function snapshot(scope: MedusaContainer, id: string) {
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    await trx.raw("set transaction isolation level repeatable read, read only");
    await trx.raw("set local statement_timeout = '2000ms'");
    const customer = await trx("customer")
      .where({ id })
      .whereNull("deleted_at")
      .select(
        "id",
        "has_account",
        "updated_at",
        ...selected(trx, customerFields),
      )
      .first();
    if (!customer) fail(404);
    const addresses = await trx("customer_address")
      .where({ customer_id: id })
      .whereNull("deleted_at")
      .select(
        "id",
        "updated_at",
        "is_default_shipping",
        "is_default_billing",
        ...selected(trx, addressFields),
      )
      .orderBy("id")
      .limit(CUSTOMER_EDIT_ADDRESS_LIMIT + 1);
    if (addresses.length > CUSTOMER_EDIT_ADDRESS_LIMIT) fail(422);
    const countries = await trx("region_country")
      .whereNull("deleted_at")
      .select("iso_2")
      .orderBy("iso_2")
      .limit(301);
    if (countries.length > 300) fail(422);
    const revision = createHash("sha256")
      .update(JSON.stringify([customer, addresses, countries]))
      .digest("hex");
    const profile = displayRecord(customer, customerFields);
    return {
      revision,
      address_limit: CUSTOMER_EDIT_ADDRESS_LIMIT,
      customer: {
        id: customer.id,
        has_account: customer.has_account,
        ...profile,
        can_edit: !profile.display_shortened,
      },
      addresses: addresses.map((row) => {
        const view = displayRecord(row, addressFields);
        return {
          id: row.id,
          is_default_shipping: row.is_default_shipping,
          is_default_billing: row.is_default_billing,
          ...view,
          can_edit: !view.display_shortened,
        };
      }),
      countries: countries.map((c) => String(c.iso_2).toLowerCase()),
    };
  });
}
export async function readCustomerEditor(
  scope: MedusaContainer,
  actor: unknown,
  target: unknown,
) {
  customerMerchantActor(actor);
  return snapshot(scope, customerId(target));
}
export async function writeCustomerEditor(
  scope: MedusaContainer,
  actor: unknown,
  target: unknown,
  raw: unknown,
) {
  customerMerchantActor(actor);
  const id = customerId(target),
    command = customerEditCommand(raw);
  return scope
    .resolve(Modules.LOCKING)
    .execute(`merchant-customer-editor:${id}`, async () => {
      const current = await snapshot(scope, id);
      if (current.revision !== command.revision) fail(409);
      if (command.operation === "profile") {
        if (!current.customer.can_edit) fail(422);
        const { result } = await updateCustomersWorkflow(scope).run({
          input: { selector: { id }, update: command.values! },
        });
        if (result.length !== 1) fail(409);
        return { id };
      }
      const address =
        command.operation === "address_create"
          ? null
          : current.addresses.find((a) => a.id === command.address_id);
      if (command.operation !== "address_create" && !address) fail(404);
      if (command.operation === "address_delete") {
        await deleteCustomerAddressesWorkflow(scope).run({
          input: { ids: [command.address_id!] },
        });
        return { id };
      }
      if (!current.countries.includes(command.values!.country_code)) fail();
      if (address && !address.can_edit) fail(422);
      if (command.operation === "address_create") {
        if (current.addresses.length >= CUSTOMER_EDIT_ADDRESS_LIMIT) fail(422);
        const { result } = await createCustomerAddressesWorkflow(scope).run({
          input: {
            addresses: [
              {
                customer_id: id,
                ...command.values!,
                is_default_shipping: false,
                is_default_billing: false,
              },
            ],
          },
        });
        return { id, address_id: result[0].id };
      }
      const { result } = await updateCustomerAddressesWorkflow(scope).run({
        input: {
          selector: { id: command.address_id!, customer_id: id },
          update: command.values!,
        },
      });
      if (result.length !== 1) fail(409);
      return { id, address_id: command.address_id };
    });
}
