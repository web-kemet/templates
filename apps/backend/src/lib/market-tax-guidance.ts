// Reference suggestions only, NOT a live tax-rate service or legal determination.
// Merchant must check the current authority guidance and their product/registration status.
const references: Record<
  string,
  { rate: number; name: string; code: string; authority_url: string }
> = {
  tr: {
    rate: 20,
    name: "KDV",
    code: "TR-KDV",
    authority_url: "https://www.gib.gov.tr/",
  },
  sa: {
    rate: 15,
    name: "VAT",
    code: "SA-VAT",
    authority_url: "https://zatca.gov.sa/",
  },
  ae: {
    rate: 5,
    name: "VAT",
    code: "AE-VAT",
    authority_url: "https://tax.gov.ae/",
  },
};
type TaxRegion = {
  id: string;
  country_code: string;
  parent_id?: string | null;
  province_code?: string | null;
  provider_id?: string | null;
  tax_rates?: ({
    name: string;
    code: string | null;
    rate: number | null;
    is_default: boolean;
    is_combinable?: boolean;
    rules?: unknown[];
  } | null)[];
};
export function marketTaxGuidance(country: string, regions: TaxRegion[]) {
  const roots = regions.filter(
    (r) => r.country_code === country && !r.parent_id && !r.province_code,
  );
  const root = roots[0];
  const advanced =
    roots.length > 1 ||
    regions.some(
      (r) =>
        r.country_code === country && Boolean(r.parent_id || r.province_code),
    ) ||
    Boolean(
      root &&
      (root.provider_id !== "tp_system" ||
        (root.tax_rates || []).length > 1 ||
        root.tax_rates?.some(
          (r) =>
            !r ||
            r.rate === null ||
            !Number.isFinite(r.rate) ||
            r.rate < 0 ||
            r.rate > 100 ||
            !r.is_default ||
            r.is_combinable ||
            r.rules?.length,
        )),
    );
  const saved = !advanced ? root?.tax_rates?.[0] : undefined;
  const reference = references[country];
  return {
    country_code: country,
    editable: !advanced,
    origin: advanced
      ? "advanced"
      : saved
        ? "saved"
        : reference
          ? "reference"
          : "missing",
    rate: saved?.rate ?? reference?.rate ?? null,
    name: saved?.name ?? reference?.name ?? "",
    code: saved?.code ?? reference?.code ?? "",
    authority_url: reference?.authority_url ?? null,
  };
}
