export const customerProfileLimits = {
  first_name: 200,
  last_name: 200,
  company_name: 200,
  phone: 80,
};
export const customerAddressLimits = {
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
export type CustomerOperation =
  | "profile"
  | "address_create"
  | "address_update"
  | "address_delete";
export type CustomerEditRow = {
  id: string;
  can_edit: boolean;
  [key: string]: unknown;
};
export type CustomerEditData = {
  revision: string;
  address_limit: number;
  customer: CustomerEditRow;
  addresses: CustomerEditRow[];
  countries: string[];
};
export type CustomerSaveState = {
  values: Record<string, string>;
  notice?: "invalid" | "conflict" | "error" | "unconfirmed";
  fields: string[];
  attempt: number;
};
export function customerFormValues(form: FormData) {
  const operation = form.get("operation");
  const limits: Record<string, number> = {
    id: 104,
    operation: 20,
    revision: 64,
    ...(operation === "profile"
      ? customerProfileLimits
      : operation === "address_delete"
        ? { address_id: 107, confirm_address_id: 107 }
        : {
            ...customerAddressLimits,
            ...(operation === "address_update" ? { address_id: 107 } : {}),
          }),
  };
  const values: Record<string, string> = {};
  const fields = new Set<string>();
  for (const [key, max] of Object.entries(limits)) {
    const raw = form.get(key);
    values[key] = typeof raw === "string" ? raw.slice(0, max) : "";
    if (
      form.getAll(key).length !== 1 ||
      typeof raw !== "string" ||
      raw.length > max ||
      /[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/.test(raw)
    )
      fields.add(key);
  }
  if (!/^cus_[A-Za-z0-9]{1,100}$/.test(values.id)) fields.add("id");
  if (!/^[a-f0-9]{64}$/.test(values.revision)) fields.add("revision");
  if (
    !["profile", "address_create", "address_update", "address_delete"].includes(
      values.operation,
    )
  )
    fields.add("operation");
  if (
    values.operation === "address_delete" ||
    values.operation === "address_update"
  ) {
    if (!/^cuaddr_[A-Za-z0-9]{1,100}$/.test(values.address_id))
      fields.add("address_id");
  }
  if (
    values.operation === "address_delete" &&
    values.confirm_address_id !== values.address_id
  )
    fields.add("confirm_address_id");
  if (["address_create", "address_update"].includes(values.operation)) {
    for (const key of ["first_name", "address_1", "city", "country_code"])
      if (!values[key]?.trim()) fields.add(key);
    if (!/^[a-z]{2}$/i.test(values.country_code?.trim() || ""))
      fields.add("country_code");
  }
  if (form.getAll("confirm").length !== 1 || form.get("confirm") !== "yes")
    fields.add("confirm");
  return { values, fields: [...fields] };
}
