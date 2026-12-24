import { initialPrice, skuInput } from "./merchant-validation";
export const productFieldLimits = {
  title_ar: 200,
  title_en: 200,
  handle: 150,
  description_ar: 5000,
  description_en: 5000,
  sku: 100,
  price: 32,
} as const;
export type ProductTextField = keyof typeof productFieldLimits;
export type ProductField = ProductTextField | "image";
export type ProductFormState = {
  attempt: number;
  status: "idle" | "validation" | "unavailable" | "rejected" | "unconfirmed";
  values: Partial<Record<ProductTextField, string>>;
  fields: ProductField[];
  imageSelected?: boolean;
};
export function productFormState(
  form: FormData,
  creating: boolean,
  currency: string,
  attempt = 0,
): ProductFormState {
  const values: ProductFormState["values"] = {},
    fields: ProductField[] = [];
  const invalid = (name: ProductField) => {
    if (!fields.includes(name)) fields.push(name);
  };
  for (const [name, max] of Object.entries(productFieldLimits) as [
    ProductTextField,
    number,
  ][]) {
    if (!creating && ["sku", "price"].includes(name)) continue;
    const raw = form.get(name);
    values[name] = typeof raw === "string" ? raw.slice(0, max) : "";
    if (
      form.getAll(name).length > 1 ||
      (raw !== null && typeof raw !== "string") ||
      (typeof raw === "string" && raw.trim().length > max)
    )
      invalid(name);
  }
  for (const name of ["title_ar", "title_en", "handle"] as const)
    if (!values[name]?.trim()) invalid(name);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values.handle?.trim() || ""))
    invalid("handle");
  if (creating) {
    try {
      initialPrice(form, currency);
    } catch {
      invalid("price");
    }
    try {
      skuInput(form);
    } catch {
      invalid("sku");
    }
  }
  const image = form.get("image");
  if (
    creating &&
    (form.getAll("image").length > 1 ||
      (image instanceof File && image.size > 5 * 1024 * 1024) ||
      (typeof image === "string" && image !== ""))
  )
    invalid("image");
  return {
    attempt:
      Number.isSafeInteger(attempt) && attempt >= 0 && attempt < 1000000
        ? attempt + 1
        : 1,
    status: fields.length ? "validation" : "idle",
    values,
    fields,
    imageSelected:
      typeof image === "object" &&
      image !== null &&
      "size" in image &&
      Number(image.size) > 0,
  };
}
