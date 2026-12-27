"use client";
import { useState } from "react";
import { countryName } from "@bubbles/locale/merchant";
import { message } from "@bubbles/locale/merchant-messages";
import { saveCommerce } from "../lib/commerce-actions";
import { MerchantSubmit } from "./merchant-submit";
import type { CommerceSettings } from "./merchant-commerce";
export function MerchantMarketTaxSetup({
  data,
  locale,
}: {
  data: CommerceSettings;
  locale: "en" | "ar" | "tr";
}) {
  const [market, setMarket] = useState(
    data.effective?.region_id || data.regions[0]?.id || "",
  );
  const region = data.regions.find((r) => r.id === market);
  const country =
    region?.countries.length === 1 ? region.countries[0].iso_2 : "";
  const guide = data.tax_guidance?.find((g) => g.country_code === country);
  const editable = Boolean(
    guide?.editable && region?.is_tax_inclusive !== null,
  );
  return (
    <section className="m-panel m-content" aria-labelledby="guided-tax-title">
      <h2 id="guided-tax-title">{message(locale, "taxSetupTitle")}</h2>
      <p>{message(locale, "taxSetupIntro")}</p>
      <label>
        {message(locale, "m0071")}
        <select
          value={market}
          onChange={(e) => setMarket(e.target.value)}
          name="tax_setup_market"
        >
          {!data.regions.length && (
            <option value="">{message(locale, "m0072")}</option>
          )}
          {data.regions.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} —{" "}
              {r.countries.map((c) => countryName(locale, c.iso_2)).join(" · ")}
            </option>
          ))}
        </select>
      </label>
      {country && guide?.fiscal_profile && (
        <div role="status" data-testid="country-tax-profile" key={country}>
          <h3>{countryName(locale, country)}</h3>
          <p>
            {message(
              locale,
              guide.fiscal_profile === "sa_zatca"
                ? "taxProfileSaudi"
                : guide.fiscal_profile === "tr_fiscal_review"
                  ? "taxProfileTurkey"
                  : guide.fiscal_profile === "us_jurisdiction_review"
                    ? "taxProfileUS"
                    : "taxProfileOther",
            )}
          </p>
          {guide.fiscal_profile === "sa_zatca" && (
            <>
              <p>{message(locale, "taxProfileZatcaPending")}</p>
              <p>
                <a href={`/${locale}/settings/invoicing`}>
                  {locale === "ar"
                    ? "إعداد هوية الفوترة والتسجيل في المحاكاة"
                    : locale === "tr"
                      ? "Faturalama kimliğini ve simülasyon kaydını ayarla"
                      : "Set up invoicing identity and simulation enrollment"}
                </a>
              </p>
            </>
          )}
        </div>
      )}
      {!country || !editable ? (
        guide?.setup_policy === "jurisdiction_required" ? null : (
          <p role="status">{message(locale, "taxSetupAdvanced")}</p>
        )
      ) : (
        <form
          key={market + data.revision}
          action={saveCommerce}
          data-testid="guided-tax-form"
        >
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="operation" value="market_country_tax" />
          <input type="hidden" name="_revision" value={data.revision} />
          <input type="hidden" name="region_id" value={market} />
          <input type="hidden" name="country_code" value={country} />
          <p role="status">
            {message(
              locale,
              guide?.origin === "saved"
                ? "taxSetupSaved"
                : guide?.origin === "reference"
                  ? "taxSetupReference"
                  : "taxSetupMissing",
            )}
          </p>
          {guide?.authority_url && (
            <p>
              <a
                href={guide.authority_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {message(locale, "taxSetupAuthority")}
              </a>
            </p>
          )}
          <label>
            {message(locale, "m0096")}
            <input
              name="name"
              required
              maxLength={100}
              defaultValue={
                guide?.name || message(locale, "taxSetupDefaultName")
              }
            />
          </label>
          <input
            type="hidden"
            name="code"
            value={guide?.code || `${country.toUpperCase()}-TAX`}
          />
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
              defaultValue={guide?.rate ?? ""}
            />
          </label>
          <label className="m-check">
            <input
              type="checkbox"
              name="is_tax_inclusive"
              defaultChecked={region?.is_tax_inclusive ?? false}
            />
            {message(locale, "m0064")}
          </label>
          <label className="m-check">
            <input type="checkbox" name="automatic_taxes" required />
            {message(locale, "taxSetupAutomatic")}
          </label>
          <label className="m-check">
            <input type="checkbox" name="tax_confirm" required />
            {message(locale, "taxSetupResponsibility")}
          </label>
          <label className="m-check">
            <input type="checkbox" name="confirm" required />
            {message(locale, "m0062")}
          </label>
          <p>{message(locale, "taxSetupScope")}</p>
          <MerchantSubmit>{message(locale, "taxSetupSave")}</MerchantSubmit>
        </form>
      )}
    </section>
  );
}
