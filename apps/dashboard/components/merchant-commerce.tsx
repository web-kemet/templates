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
  locale: "en" | "ar";
  notice?: string;
}) {
  const ar = locale === "ar";
  const t = (en: string, arabic: string) => (ar ? arabic : en);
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
      {t(
        "I confirm this live commercial configuration change.",
        "أؤكد هذا التغيير في الإعدادات التجارية الحية.",
      )}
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
        {t(
          "Calculate taxes automatically using configured tax regions",
          "حساب الضرائب تلقائياً باستخدام مناطق الضرائب المعدّة",
        )}
      </label>
      <label className="m-check">
        <input
          type="checkbox"
          name="is_tax_inclusive"
          defaultChecked={inclusive}
        />
        {t(
          "Region-specific prices include tax (base prices use the currency setting below)",
          "الأسعار الخاصة بالمنطقة شاملة الضريبة (الأسعار الأساسية تتبع إعداد العملة أدناه)",
        )}
      </label>
    </>
  );
  return (
    <div className="m-shipping m-content">
      <p className="m-notice">
        {t(
          "Tax configuration is not tax advice, VAT registration, an exemption decision or ZATCA e-invoicing compliance. Verify obligations with your accountant. Existing carts keep their original market and currency; new carts use the current default.",
          "إعداد الضريبة ليس استشارة ضريبية أو تسجيل ضريبة قيمة مضافة أو قرار إعفاء أو امتثالاً للفوترة الإلكترونية لدى هيئة الزكاة والضريبة والجمارك. راجع محاسبك. تحتفظ السلال الحالية بسوقها وعملتها؛ وتستخدم السلال الجديدة السوق الافتراضي الحالي.",
        )}
      </p>
      {notice && (
        <p className="m-notice" role={notice === "saved" ? "status" : "alert"}>
          {notice === "saved"
            ? t("Commerce configuration saved.", "تم حفظ الإعدادات التجارية.")
            : t(
                "Could not save. Check values and reload to avoid stale changes. Advanced tax configurations must use native administration.",
                "تعذّر الحفظ. تحقق من القيم وأعد التحميل لتجنب تغييرات قديمة. تُدار إعدادات الضرائب المتقدمة من لوحة الإدارة الأصلية.",
              )}
        </p>
      )}
      <section className="m-panel">
        <h2>{t("Default storefront market", "سوق المتجر الافتراضي")}</h2>
        <p>
          {t("Current currency:", "العملة الحالية:")}{" "}
          <bdi>{data.effective?.currency_code.toUpperCase() || "—"}</bdi>
        </p>
        <p>
          {t(
            "Changing market does not convert product prices, add inventory or create shipping rates. Configure a base price and shipping rate in the new currency before switching. Other supported currencies are preserved.",
            "تغيير السوق لا يحوّل أسعار المنتجات ولا يضيف مخزوناً أو أسعار شحن. جهّز أسعار المنتجات والشحن بالعملة الجديدة قبل التبديل. تُحفظ العملات المدعومة الأخرى.",
          )}
        </p>
        <form action={saveCommerce} data-testid="market-form">
          {hidden("market")}
          <label>
            {t("Default market and currency", "السوق والعملة الافتراضيان")}
            <select
              required
              name="region_id"
              defaultValue={data.effective?.region_id || ""}
            >
              <option value="" disabled>
                {t("Choose market", "اختر السوق")}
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
          <MerchantSubmit>
            {t("Set default market", "تعيين السوق الافتراضي")}
          </MerchantSubmit>
        </form>
      </section>
      <section className="m-panel">
        <h2>
          {t("Markets & price tax treatment", "الأسواق ومعالجة ضريبة الأسعار")}
        </h2>
        {data.regions.map((r) => (
          <details key={r.id}>
            <summary>
              {r.name} — {r.currency_code.toUpperCase()}
            </summary>
            <p>{r.countries.map((c) => c.display_name).join(" · ")}</p>
            <p>
              {t(
                "Tax changes affect live calculations, not stored product amounts. Review carts after any change.",
                "تؤثر تغييرات الضريبة على الحسابات الحية، لا على مبالغ المنتجات المحفوظة. راجع السلال بعد أي تغيير.",
              )}
            </p>
            {r.is_tax_inclusive !== null ? (
              <form action={saveCommerce} data-testid="tax-mode-form">
                {hidden("tax_mode")}
                <input type="hidden" name="region_id" value={r.id} />
                {modes(r.automatic_taxes, r.is_tax_inclusive)}
                {confirm}
                <MerchantSubmit>
                  {t("Save tax treatment", "حفظ المعالجة الضريبية")}
                </MerchantSubmit>
              </form>
            ) : (
              <p>
                {t(
                  "Missing native price preference — repair in native administration.",
                  "تفضيل السعر الأصلي مفقود — أصلحه من لوحة الإدارة الأصلية.",
                )}
              </p>
            )}
          </details>
        ))}
        <details>
          <summary>{t("Create market", "إنشاء سوق")}</summary>
          <form action={saveCommerce} data-testid="create-market-form">
            {hidden("create_market")}
            <label>
              {t("Market name", "اسم السوق")}
              <input name="name" maxLength={100} required />
            </label>
            <label>
              {t("Currency", "العملة")}
              <select name="currency_code" required defaultValue="">
                <option value="" disabled>
                  {t("Choose currency", "اختر العملة")}
                </option>
                {data.currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code.toUpperCase()} — {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t(
                "Unassigned ISO country codes, comma-separated",
                "رموز ISO لبلدان غير معيّنة، مفصولة بفاصلة",
              )}
              <input name="countries" required dir="ltr" maxLength={500} />
            </label>
            <details>
              <summary>{t("Available countries", "البلدان المتاحة")}</summary>
              <p>
                {data.countries
                  .filter((c) => !c.region_id)
                  .map((c) => `${c.code.toUpperCase()} — ${c.name}`)
                  .join(" · ")}
              </p>
            </details>
            {modes()}
            {confirm}
            <MerchantSubmit>
              {t("Create market (not default)", "إنشاء السوق (ليس افتراضياً)")}
            </MerchantSubmit>
          </form>
        </details>
      </section>
      <section className="m-panel">
        <h2>
          {t(
            "Base-price tax inclusion by currency",
            "شمول ضريبة السعر الأساسي حسب العملة",
          )}
        </h2>
        <p>
          {t(
            "This applies to all ordinary product and shipping base prices in the chosen currency, across every market using it. Region-specific prices use their region preference instead. Changing this flag does not rewrite stored amounts or existing cart line-item flags. Review fresh carts and any open carts after changes.",
            "ينطبق هذا على أسعار المنتجات والشحن الأساسية بتلك العملة في جميع الأسواق التي تستخدمها. تتبع الأسعار الخاصة بمنطقة إعداد منطقتها بدلاً منه. لا يغيّر هذا المبالغ المحفوظة أو علامات الضريبة في بنود السلال الحالية. راجع السلال الجديدة والمفتوحة بعد التغيير.",
          )}
        </p>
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
                  ? t("Tax included", "شامل الضريبة")
                  : t("Tax added to price", "تُضاف الضريبة إلى السعر")}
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
                  {t(
                    "Base prices in this currency include tax",
                    "الأسعار الأساسية بهذه العملة شاملة الضريبة",
                  )}
                </label>
                {confirm}
                <MerchantSubmit>
                  {t("Save currency tax inclusion", "حفظ شمول ضريبة العملة")}
                </MerchantSubmit>
              </form>
            </details>
          ))}
      </section>
      <section className="m-panel">
        <h2>
          {t(
            "Country default tax / VAT",
            "الضريبة الافتراضية للبلد / القيمة المضافة",
          )}
        </h2>
        <p>
          {t(
            "Saudi 15% VAT is optional: enter country SA and rate 15 only when applicable. Enter 0 for a 0% default rate; this does not establish a legal exemption. No tax settings change until you confirm and save. Province overrides, tax rules, combined rates and third-party providers are read-only here.",
            "ضريبة السعودية 15٪ اختيارية: اختر SA وأدخل 15 فقط عند انطباقها. أدخل 0 لسعر ضريبة افتراضي 0٪؛ هذا لا يُثبت إعفاءً قانونياً. لا تتغير الإعدادات حتى تؤكد وتحفظ. إعدادات المقاطعات والقواعد والضرائب المركّبة والمزوّدين الخارجيين للقراءة فقط هنا.",
          )}
        </p>
        <ul>
          {data.tax_regions.map((r) => (
            <li key={r.id}>
              {r.country_code.toUpperCase()} {r.province_code || ""} ·{" "}
              {r.provider_id || "—"} ·{" "}
              {r.tax_rates
                .map((rate) => `${rate.name}: ${rate.rate}%`)
                .join(" · ") || t("No rates", "لا توجد نسب")}
            </li>
          ))}
        </ul>
        <form action={saveCommerce} data-testid="country-tax-form">
          {hidden("country_tax")}
          <label>
            {t("Country", "البلد")}
            <select name="country_code" required defaultValue="">
              <option value="" disabled>
                {t("Choose country", "اختر البلد")}
              </option>
              {data.countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code.toUpperCase()} — {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Tax label", "اسم الضريبة")}
            <input name="name" required maxLength={100} />
          </label>
          <label>
            {t("Tax code", "رمز الضريبة")}
            <input name="code" required maxLength={100} dir="ltr" />
          </label>
          <label>
            {t(
              "Default rate (%) — e.g. 15 or 0",
              "النسبة الافتراضية (٪) — مثلاً 15 أو 0",
            )}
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
            {t(
              "I have verified the applicable tax obligations and understand this replaces the simple country default rate.",
              "تحققت من الالتزامات الضريبية وأفهم أن هذا يستبدل النسبة الافتراضية البسيطة للبلد.",
            )}
          </label>
          {confirm}
          <MerchantSubmit>
            {t("Save country default tax", "حفظ الضريبة الافتراضية للبلد")}
          </MerchantSubmit>
        </form>
      </section>
    </div>
  );
}
