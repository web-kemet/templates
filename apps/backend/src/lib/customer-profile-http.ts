import type {
  MedusaRequest,
  MedusaResponse,
  MedusaNextFunction,
} from "@medusajs/framework/http";
import { privateHttp } from "./private-http";

const profileFields = [
  "id",
  "email",
  "company_name",
  "first_name",
  "last_name",
  "phone",
  "has_account",
  "created_at",
  "updated_at",
];
const addressFields = [
  "id",
  "address_name",
  "company",
  "first_name",
  "last_name",
  "address_1",
  "address_2",
  "city",
  "province",
  "postal_code",
  "country_code",
  "phone",
  "is_default_shipping",
  "is_default_billing",
  "created_at",
  "updated_at",
];
function project(
  value: unknown,
  fields: string[],
): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  return Object.fromEntries(
    fields
      .filter((key) => Object.prototype.hasOwnProperty.call(input, key))
      .map((key) => [key, input[key]]),
  );
}
function customer(value: unknown) {
  const result = project(value, profileFields);
  if (result && Array.isArray((value as Record<string, unknown>).addresses))
    result.addresses = (
      (value as Record<string, unknown>).addresses as unknown[]
    ).map((address) => project(address, addressFields));
  return result;
}
/** Explicit response projection, including native address writes that return the parent customer. */
export function publicCustomerResponse(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const input = value as Record<string, unknown>;
  // Do not rewrite native errors or invent success from a failed request.
  if (
    !(
      "customer" in input ||
      "address" in input ||
      "addresses" in input ||
      "parent" in input
    )
  )
    return value;
  const output: Record<string, unknown> = {};
  for (const key of ["id", "object", "deleted", "count", "offset", "limit"])
    if (Object.prototype.hasOwnProperty.call(input, key))
      output[key] = input[key];
  if ("customer" in input) output.customer = customer(input.customer);
  if ("parent" in input) output.parent = customer(input.parent);
  if ("address" in input)
    output.address = project(input.address, addressFields);
  if (Array.isArray(input.addresses))
    output.addresses = input.addresses.map((address) =>
      project(address, addressFields),
    );
  return output;
}
/** Keep the native ownership/workflows, not its open-ended metadata write/read contract. */
export function customerProfileHttp(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  privateHttp(req, res, () => {});
  let path: string;
  try {
    path = decodeURIComponent(req.originalUrl.split("?")[0])
      .toLowerCase()
      .replace(/\/+$/, "");
  } catch {
    return res.status(400).json({ code: "invalid_customer_fields" });
  }
  if (req.method === "POST" && path === "/store/customers")
    return res.status(404).json({ code: "use_customer_registration" });
  if (["POST", "PUT", "PATCH"].includes(req.method)) {
    const body = req.body;
    const allowed =
      path === "/store/customers/me"
        ? ["first_name", "last_name", "phone", "company_name"]
        : addressFields.filter(
            (key) => !["id", "created_at", "updated_at"].includes(key),
          );
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).some((key) => !allowed.includes(key))
    )
      return res.status(400).json({ code: "invalid_customer_fields" });
  }
  // Prevent private/large relation selection before native query execution too.
  // Custom/native middleware ordering may place us before OR after transformation.
  const disallowed = [
    "metadata",
    "orders",
    "addresses.metadata",
    "addresses.customer_id",
  ];
  req.disallowed = [...new Set([...(req.disallowed || []), ...disallowed])];
  if (req.queryConfig?.fields)
    req.queryConfig.fields = req.queryConfig.fields.filter(
      (field) =>
        !disallowed.some(
          (blocked) =>
            field.replace(/^\*/, "") === blocked ||
            field.replace(/^\*/, "").startsWith(blocked + "."),
        ),
    );
  const json = res.json.bind(res);
  res.json = ((body: unknown) =>
    json(publicCustomerResponse(body))) as typeof res.json;
  return next();
}
