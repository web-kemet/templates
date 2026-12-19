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
    (!p.campaign || simpleSchedule(p.campaign)) &&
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

/** Merchant inputs explicitly use UTC, independent of browser/server timezone. */
export function offerSchedule(form: FormData) {
  const date = (name: string) => {
    const raw = String(form.get(name) || "");
    if (!raw) return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw))
      throw Error("Use UTC date and time");
    const iso = raw + ":00.000Z";
    if (
      !Number.isFinite(Date.parse(iso)) ||
      new Date(iso).toISOString() !== iso
    )
      throw Error("Invalid schedule date");
    return iso;
  };
  const starts_at = date("starts_at"),
    ends_at = date("ends_at");
  if (starts_at && ends_at && starts_at >= ends_at)
    throw Error("End must follow start");
  return { starts_at, ends_at };
}
export function simpleSchedule(campaign: unknown): campaign is {
  id: string;
  campaign_identifier: string;
  starts_at: string | null;
  ends_at: string | null;
  updated_at: string;
  budget?: unknown;
} {
  if (!campaign || typeof campaign !== "object") return false;
  const c = campaign as Record<string, unknown>;
  return (
    typeof c.id === "string" &&
    /^procamp_[A-Za-z0-9]+$/.test(c.id) &&
    typeof c.campaign_identifier === "string" &&
    /^offer-window-[a-f0-9]{32}$/.test(c.campaign_identifier) &&
    !c.budget
  );
}
