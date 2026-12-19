export const addressFields = [
  "first_name",
  "last_name",
  "address_1",
  "address_2",
  "city",
  "postal_code",
  "country_code",
  "phone",
  "email",
] as const;
export type AddressField = (typeof addressFields)[number];
export type AddressValues = Record<AddressField, string>;
export type AddressState = {
  values: Partial<AddressValues>;
  errors: Partial<Record<AddressField, string>>;
  notice?: "saved" | "invalid" | "connection" | "empty" | "tax";
};
export function addressInput(form: FormData, allowed: string[]) {
  const values = Object.fromEntries(
    addressFields.map((name) => [name, String(form.get(name) || "").trim()]),
  ) as AddressValues;
  const errors: AddressState["errors"] = {};
  for (const name of addressFields) {
    const max = name === "email" ? 254 : name === "phone" ? 40 : 200;
    if (values[name].length > max || /[\x00-\x1f\x7f]/.test(values[name]))
      errors[name] = "invalid";
  }
  for (const name of [
    "first_name",
    "last_name",
    "address_1",
    "city",
    "postal_code",
    "email",
  ] as AddressField[])
    if (!values[name]) errors[name] = "required";
  values.country_code = values.country_code.toLowerCase();
  if (!allowed.includes(values.country_code)) errors.country_code = "country";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = "email";
  values.postal_code = values.postal_code
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776));
  if (values.country_code === "sa" && !/^\d{5}$/.test(values.postal_code))
    errors.postal_code = "postal";
  if (
    values.phone &&
    (!/^[+\d ()-]+$/.test(values.phone) ||
      values.phone.replace(/\D/g, "").length < 7 ||
      values.phone.replace(/\D/g, "").length > 20)
  )
    errors.phone = "phone";
  return { values, errors };
}
export function addressError(code: string, ar: boolean) {
  const messages: Record<string, [string, string]> = {
    required: ["This field is required.", "هذا الحقل مطلوب."],
    invalid: [
      "Check the format and length of this field.",
      "تحقّق من صيغة الحقل وطوله.",
    ],
    country: [
      "Choose a country available for this cart.",
      "اختر دولة متاحة لهذه السلّة.",
    ],
    email: ["Enter a valid email address.", "أدخل بريداً إلكترونياً صالحاً."],
    postal: [
      "Enter a five-digit Saudi postal code.",
      "أدخل رمزاً بريدياً سعودياً من خمسة أرقام.",
    ],
    phone: [
      "Use 7–20 digits, with optional +, spaces, brackets or hyphens.",
      "استخدم من ٧ إلى ٢٠ رقماً، مع علامة + أو مسافات أو أقواس أو شرطات اختيارية.",
    ],
  };
  return (messages[code] || messages.invalid)[ar ? 1 : 0];
}

/** Pure allowlisted projection; caller must load addresses through the verified customer session. */
export function savedCheckoutAddress(
  addresses: { id: string; [key: string]: unknown }[],
  id: unknown,
  email: string,
  allowed: string[],
) {
  if (typeof id !== "string" || !/^[A-Za-z0-9_]{1,120}$/.test(id))
    throw Error("Invalid saved address");
  const owned = addresses.filter((a) => a.id === id);
  if (owned.length !== 1) throw Error("Saved address unavailable");
  const form = new FormData();
  for (const name of [
    "first_name",
    "last_name",
    "address_1",
    "address_2",
    "city",
    "postal_code",
    "country_code",
    "phone",
  ])
    form.set(
      name,
      typeof owned[0][name] === "string" ? (owned[0][name] as string) : "",
    );
  form.set("email", email);
  const result = addressInput(form, allowed);
  if (Object.keys(result.errors).length)
    throw Error("Saved address not valid for this cart");
  return result.values;
}
