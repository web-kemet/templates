import { MerchantMarketTaxSetup } from "./merchant-market-tax-setup";
import { MerchantChoiceList } from "./merchant-choice-list";
import { countryName, currencyName } from "@bubbles/locale/merchant";
import { message } from "@bubbles/locale/merchant-messages";
import { saveCommerce } from "../lib/commerce-actions";
import { MerchantSubmit } from "./merchant-submit";
export type CommerceSettings = {
  revision: string;
  effective: { region_id: string; currency_code: string } | null;
  default_currency: string | null;
  supported_currencies: { currency_code: string; is_default: boolean }[];
  currency_preferences: {
    id: string;
    currency_code: string;
    is_tax_inclusive: boolean;
  }[];
  regions: {
    id: string;
    name: string;
    currency_code: string;
    automatic_taxes: boolean;
    is_tax_inclusive: boolean | null;
    countries: { iso_2: string; display_name: string }[];
  }[];
  tax_guidance?: {
    country_code: string;
    tax_system?: "vat" | "sales_tax" | "review";
    setup_policy?: "jurisdiction_required" | "country_default_review";
    fiscal_profile?:
      | "sa_zatca"
      | "tr_fiscal_review"
      | "us_jurisdiction_review"
      | "local_review";
    fiscal_issuance_ready?: boolean;
    editable: boolean;
    origin: string;
    rate: number | null;
    name: string;
    code: string;
    authority_url: string | null;
  }[];
  tax_regions: {
    id: string;
    country_code: string;
    province_code: string | null;
    parent_id: string | null;
    provider_id: string;
    tax_rates: {
      id: string;
      name: string;
      code: string;
      rate: number;
      is_default: boolean;
      is_combinable: boolean;
      rules: { id: string }[];
    }[];
  }[];
  currencies: { code: string; name: string }[];
  countries: { code: string; name: string; region_id: string | null }[];
};
export function MerchantCommerce({
  data,
  locale,
  notice,
}: {
  data: CommerceSettings;
  locale: "en" | "ar" | "tr";
  notice?: string;
}) {
  const ar = locale === "ar";
  const hidden = (operation: string) => (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="operation" value={operation} />
      <input type="hidden" name="_revision" value={data.revision} />
    </>
  );
  const confirm = (
    <label className="m-check">
      <input type="checkbox" name="confirm" required />
      {message(locale, "m0062")}
    </label>
  );
  const modes = (automatic = false, inclusive = false) => (
    <>
      <label className="m-check">
        <input
          type="checkbox"
          name="automatic_taxes"
          defaultChecked={automatic}
        />
        {message(locale, "m0063")}
      </label>
      <label className="m-check">
        <input
          type="checkbox"
          name="is_tax_inclusive"
          defaultChecked={inclusive}
        />
        {message(locale, "m0064")}
      </label>
    </>
  );
  return (
    <div className="m-shipping m-content">
      <p className="m-notice">{message(locale, "m0065")}</p>
      {notice && (
        <p className="m-notice" role={notice === "saved" ? "status" : "alert"}>
          {notice === "saved"
            ? message(locale, "m0066")
            : message(locale, "m0067")}
        </p>
      )}
      <section className="m-panel">
        <h2>{message(locale, "m0068")}</h2>
        <p>
          {message(locale, "m0069")}{" "}
          <bdi>{data.effective?.currency_code.toUpperCase() || "—"}</bdi>
        </p>
        <p>{message(locale, "m0070")}</p>
        <form action={saveCommerce} data-testid="market-form">
          {hidden("market")}
          <label>
            {message(locale, "m0071")}
            <select
              required
              name="region_id"
              defaultValue={data.effective?.region_id || ""}
            >
              <option value="" disabled>
                {message(locale, "m0072")}
              </option>
              {data.regions
                .filter((r) => r.countries.length)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} · {r.currency_code.toUpperCase()}
                  </option>
                ))}
            </select>
          </label>
          {confirm}
          <MerchantSubmit>{message(locale, "m0073")}</MerchantSubmit>
        </form>
      </section>
      <section className="m-panel">
        <h2>{message(locale, "m0074")}</h2>
        {data.regions.map((r) => (
          <details key={r.id}>
            <summary>
              {r.name} — {r.currency_code.toUpperCase()}
            </summary>
            <p>
              {r.countries.map((c) => countryName(locale, c.iso_2)).join(" · ")}
            </p>
            <p>{message(locale, "m0075")}</p>
            {r.is_tax_inclusive !== null ? (
              <form action={saveCommerce} data-testid="tax-mode-form">
                {hidden("tax_mode")}
                <input type="hidden" name="region_id" value={r.id} />
                {modes(r.automatic_taxes, r.is_tax_inclusive)}
                {confirm}
                <MerchantSubmit>{message(locale, "m0076")}</MerchantSubmit>
              </form>
            ) : (
              <p>{message(locale, "m0077")}</p>
            )}
          </details>
        ))}
        <details>
          <summary>{message(locale, "m0078")}</summary>
          <form action={saveCommerce} data-testid="create-market-form">
            {hidden("create_market")}
            <label>
              {message(locale, "m0079")}
              <input name="name" maxLength={100} required />
            </label>
            <label>
              {message(locale, "m0080")}
              <select name="currency_code" required defaultValue="">
                <option value="" disabled>
                  {message(locale, "m0081")}
                </option>
                {data.currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code.toUpperCase()} — {currencyName(locale, c.code)}
                  </option>
                ))}
              </select>
            </label>
            <MerchantChoiceList
              name="countries"
              label={message(locale, "m0082")}
              searchLabel={message(locale, "searchCountries")}
              choices={data.countries.map((c) => ({
                value: c.code,
                label:
                  countryName(locale, c.code) +
                  (c.region_id
                    ? ` — ${message(locale, "countryAlreadyAssigned")}`
                    : ""),
                disabled: Boolean(c.region_id),
              }))}
            />
            {modes()}
            {confirm}
            <MerchantSubmit>{message(locale, "m0084")}</MerchantSubmit>
          </form>
        </details>
      </section>
      <section className="m-panel">
        <h2>{message(locale, "m0085")}</h2>
        <p>{message(locale, "m0086")}</p>
        {[
          ...new Set([
            ...data.supported_currencies.map((c) => c.currency_code),
            ...data.regions.map((r) => r.currency_code),
          ]),
        ]
          .sort()
          .map((currency) => (
            <details key={currency}>
              <summary>
                {currency.toUpperCase()} —{" "}
                {data.currency_preferences.find(
                  (p) => p.currency_code === currency,
                )?.is_tax_inclusive
                  ? message(locale, "m0087")
                  : message(locale, "m0088")}
              </summary>
              <form action={saveCommerce} data-testid="currency-tax-form">
                {hidden("currency_tax_mode")}
                <input type="hidden" name="currency_code" value={currency} />
                <label className="m-check">
                  <input
                    type="checkbox"
                    name="is_tax_inclusive"
                    defaultChecked={
                      data.currency_preferences.find(
                        (p) => p.currency_code === currency,
                      )?.is_tax_inclusive || false
                    }
                  />
                  {message(locale, "m0089")}
                </label>
                {confirm}
                <MerchantSubmit>{message(locale, "m0090")}</MerchantSubmit>
              </form>
            </details>
          ))}
      </section>
      <MerchantMarketTaxSetup data={data} locale={locale} />
      <section className="m-panel">
        <h2>{message(locale, "m0091")}</h2>
        <p>{message(locale, "m0092")}</p>
        <ul>
          {data.tax_regions.map((r) => (
            <li key={r.id}>
              {r.country_code.toUpperCase()} {r.province_code || ""} ·{" "}
              {r.provider_id || "—"} ·{" "}
              {r.tax_rates
                .map((rate) => `${rate.name}: ${rate.rate}%`)
                .join(" · ") || message(locale, "m0093")}
            </li>
          ))}
        </ul>
        <form action={saveCommerce} data-testid="country-tax-form">
          {hidden("country_tax")}
          <label>
            {message(locale, "m0094")}
            <select name="country_code" required defaultValue="">
              <option value="" disabled>
                {message(locale, "m0095")}
              </option>
              {data.countries
                .filter((c) => c.code !== "us")
                .map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code.toUpperCase()} — {countryName(locale, c.code)}
                  </option>
                ))}
            </select>
          </label>
          <label>
            {message(locale, "m0096")}
            <input name="name" required maxLength={100} />
          </label>
          <label>
            {message(locale, "m0097")}
            <input name="code" required maxLength={100} dir="ltr" />
          </label>
          <label>
            {message(locale, "m0098")}
            <input
              name="rate"
              type="number"
              required
              min="0"
              max="100"
              step="0.0001"
              dir="ltr"
            />
          </label>
          <label className="m-check">
            <input type="checkbox" name="tax_confirm" required />
            {message(locale, "m0099")}
          </label>
          {confirm}
          <MerchantSubmit>{message(locale, "m0100")}</MerchantSubmit>
        </form>
      </section>
    </div>
  );
}
