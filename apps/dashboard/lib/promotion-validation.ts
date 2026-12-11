export function offerInput(form: FormData) {
  const code = String(form.get("code") || "")
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]{2,39}$/.test(code)) throw new Error("Invalid code");
  const raw = String(form.get("percentage") || "");
  if (!/^\d+(\.\d{1,2})?$/.test(raw) || Number(raw) <= 0 || Number(raw) > 100)
    throw new Error("Invalid percentage");
  const mode = String(form.get("mode"));
  if (!["code", "automatic"].includes(mode)) throw new Error("Invalid mode");
  return { code, value: Number(raw), is_automatic: mode === "automatic" };
}
export type Offer = {
  id: string;
  code: string;
  type: string;
  status: string;
  is_automatic: boolean;
  is_tax_inclusive: boolean;
  limit: number | null;
  used: number;
  updated_at: string;
  campaign?: unknown;
  rules?: unknown[];
  application_method: {
    type: string;
    target_type: string;
    allocation: string;
    value: number;
    currency_code?: string | null;
    max_quantity?: number | null;
    buy_rules?: unknown[];
    target_rules?: unknown[];
  };
};
export function simpleOffer(p: Offer) {
  const a = p.application_method;
  return (
    p.type === "standard" &&
    !p.campaign &&
    !p.limit &&
    !p.is_tax_inclusive &&
    !p.rules?.length &&
    a?.type === "percentage" &&
    a.target_type === "order" &&
    a.allocation === "across" &&
    !a.currency_code &&
    !a.max_quantity &&
    !a.buy_rules?.length &&
    !a.target_rules?.length
  );
}
