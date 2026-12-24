import { offerInput, offerSchedule } from "./promotion-validation";
export const offerFieldLimits = {
  code: 40,
  percentage: 16,
  mode: 16,
  starts_at: 16,
  ends_at: 16,
  confirm_code: 40,
} as const;
export type OfferField = keyof typeof offerFieldLimits;
export type OfferFormState = {
  status: "idle" | "validation" | "rejected" | "unconfirmed";
  attempt: number;
  values: Partial<Record<OfferField, string>>;
  fields: OfferField[];
};
export function offerFormState(form: FormData, attempt = 0): OfferFormState {
  const state: OfferFormState = {
    status: "validation",
    attempt: Number.isSafeInteger(attempt)
      ? Math.min(Math.max(attempt, 0) + 1, 1000000)
      : 1,
    values: {},
    fields: [],
  };
  const invalid = (key: OfferField) => {
    if (!state.fields.includes(key)) state.fields.push(key);
  };
  const operation = form.get("operation");
  for (const [key, limit] of Object.entries(offerFieldLimits) as [
    OfferField,
    number,
  ][]) {
    if (
      operation === "status" ? key !== "confirm_code" : key === "confirm_code"
    )
      continue;
    const value = form.get(key);
    state.values[key] = typeof value === "string" ? value.slice(0, limit) : "";
    if (
      form.getAll(key).length > 1 ||
      (value !== null && typeof value !== "string") ||
      (typeof value === "string" && value.length > limit)
    )
      invalid(key);
  }
  if (operation === "create" || operation === "edit") {
    try {
      offerInput(form);
    } catch {
      if (
        !/^[A-Za-z0-9][A-Za-z0-9_-]{2,39}$/.test(
          state.values.code?.trim() || "",
        )
      )
        invalid("code");
      if (
        !/^\d+(\.\d{1,2})?$/.test(state.values.percentage || "") ||
        Number(state.values.percentage) <= 0 ||
        Number(state.values.percentage) > 100
      )
        invalid("percentage");
      if (!["code", "automatic"].includes(state.values.mode || ""))
        invalid("mode");
    }
    try {
      offerSchedule(form);
    } catch {
      invalid("starts_at");
      invalid("ends_at");
    }
  } else if (operation === "status" && !state.values.confirm_code)
    invalid("confirm_code");
  return state;
}
