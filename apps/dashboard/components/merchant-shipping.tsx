import { currencyStep } from "../lib/merchant-validation";
import { saveShipping } from "../lib/shipping-actions";
import { MerchantSubmit } from "./merchant-submit";
export type ShippingSetup = {
  revision: string;
  channel_id: string | null;
  currencies: string[];
  countries: { code: string; name: string }[];
  profiles: { id: string; name: string }[];
  locations: {
    id: string;
    name: string;
    sales_channels: { id: string }[];
    fulfillment_providers: { id: string }[];
    fulfillment_sets: {
      id: string;
      name: string;
      type: string;
      service_zones: {
        id: string;
        name: string;
        geo_zones: { type: string; country_code: string }[];
      }[];
    }[];
  }[];
  options: {
    id: string;
    name: string;
    shipping_profile_id: string;
    service_zone_id: string;
    price_type: string;
    provider_id: string;
    editable: boolean;
    rules: { attribute: string; value: string }[];
    prices: { currency_code: string; amount: number }[];
  }[];
};
export function MerchantShipping({
  data,
  locale,
  notice,
}: {
  data: ShippingSetup;
  locale: "ar" | "en";
  notice?: string;
}) {
  const ar = locale === "ar";
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const sets = data.locations.flatMap((l) =>
    l.fulfillment_sets
      .filter((s) => s.type === "shipping")
      .map((s) => ({ ...s, location: l })),
  );
  const zones = sets.flatMap((s) =>
    s.service_zones.map((z) => ({ ...z, set: s })),
  );
  const usableZones = zones.filter(
    (z) =>
      z.set.location.sales_channels.some((c) => c.id === data.channel_id) &&
      z.set.location.fulfillment_providers.some(
        (p) => p.id === "manual_manual",
      ),
  );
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
        "I confirm this shipping configuration change.",
        "أؤكد هذا التغيير في إعدادات الشحن.",
      )}
    </label>
  );
  const name = (value = "") => (
    <label>
      {t("Name", "الاسم")}
      <input name="name" maxLength={100} required defaultValue={value} />
    </label>
  );
  const prices = (values: { currency_code: string; amount: number }[] = []) => (
    <fieldset>
      <legend>
        {t(
          "Flat amounts — blank means unavailable in that currency",
          "الأسعار الثابتة — اترك العملة فارغة لعدم إتاحتها",
        )}
      </legend>
      <div className="m-form-grid">
        {data.currencies.map((c) => (
          <label key={c}>
            {c.toUpperCase()}
            <input
              aria-label={`${t("Shipping amount", "مبلغ الشحن")} ${c.toUpperCase()}`}
              dir="ltr"
              name={`price_${c}`}
              type="number"
              min="0"
              max="1000000"
              step={currencyStep(c)}
              defaultValue={
                values.find((p) => p.currency_code === c)?.amount ?? ""
              }
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
  return (
    <div className="m-shipping m-content">
      <p className="m-notice">
        {t(
          "Only manual flat shipping is supported here. No live carrier connection or delivery-time promise. Checkout still checks address, currency, profile and cart; mixed-profile carts remain blocked.",
          "تدعم هذه الصفحة الشحن اليدوي بسعر ثابت فقط، دون اتصال بشركة شحن أو وعد بموعد تسليم. يتحقق الدفع من العنوان والعملة والملف والسلة؛ وتبقى السلال متعددة ملفات الشحن محظورة.",
        )}
      </p>
      {notice && (
        <p role={notice === "saved" ? "status" : "alert"} className="m-notice">
          {notice === "saved"
            ? t("Shipping configuration saved.", "تم حفظ إعدادات الشحن.")
            : t(
                "Could not save. Nothing is automatically retried. Check the values and reload if another editor made changes.",
                "تعذّر الحفظ. لا تتم إعادة المحاولة تلقائياً. تحقق من القيم وأعد التحميل إذا عدّل مستخدم آخر الإعدادات.",
              )}
        </p>
      )}
      <section className="m-panel">
        <h2>{t("1. Shipping profiles", "١. ملفات الشحن")}</h2>
        <p>
          {t(
            "Assign profiles from each product’s edit page. Creating a profile does not change any product.",
            "عيّن الملف من صفحة تعديل كل منتج. إنشاء ملف لا يغيّر المنتجات.",
          )}
        </p>
        <ul>
          {data.profiles.map((p) => (
            <li key={p.id}>{p.name}</li>
          ))}
        </ul>
        <details>
          <summary>{t("Create shipping profile", "إنشاء ملف شحن")}</summary>
          <form action={saveShipping} data-testid="profile-form">
            {hidden("profile")}
            {name()}
            {confirm}
            <MerchantSubmit>
              {t("Create profile", "إنشاء الملف")}
            </MerchantSubmit>
          </form>
        </details>
      </section>
      <section className="m-panel">
        <h2>
          {t("2. Locations & country zones", "٢. المواقع ومناطق البلدان")}
        </h2>
        {data.locations.map((l) => (
          <div key={l.id}>
            <h3>{l.name}</h3>
            <p>
              {l.sales_channels.some((c) => c.id === data.channel_id)
                ? t(
                    "Default sales channel linked",
                    "مرتبط بقناة البيع الافتراضية",
                  )
                : t(
                    "Needs default sales-channel link in stock-location administration",
                    "يحتاج إلى ربط قناة البيع الافتراضية من إدارة مواقع المخزون",
                  )}{" "}
              ·{" "}
              {l.fulfillment_providers.some((p) => p.id === "manual_manual")
                ? t("Manual fulfillment linked", "الشحن اليدوي مرتبط")
                : t("Manual fulfillment not linked", "الشحن اليدوي غير مرتبط")}
            </p>
            {(!l.sales_channels.some((c) => c.id === data.channel_id) ||
              !l.fulfillment_providers.some(
                (p) => p.id === "manual_manual",
              )) && (
              <form action={saveShipping} data-testid="link-location-form">
                {hidden("link_location")}
                <input type="hidden" name="location_id" value={l.id} />
                <p>
                  {t(
                    "Add the default sales channel and manual fulfillment links without removing any existing links.",
                    "إضافة روابط قناة البيع الافتراضية والشحن اليدوي دون إزالة الروابط الحالية.",
                  )}
                </p>
                {confirm}
                <MerchantSubmit>
                  {t(
                    "Enable location for storefront shipping",
                    "تمكين الموقع لشحن المتجر",
                  )}
                </MerchantSubmit>
              </form>
            )}
          </div>
        ))}
        <ul>
          {zones.map((z) => (
            <li key={z.id}>
              <strong>{z.name}</strong> — {z.set.location.name} / {z.set.name}:{" "}
              {z.geo_zones.map((g, i) => (
                <span key={i}>
                  {i ? ", " : ""}
                  {g.type === "country"
                    ? g.country_code.toUpperCase()
                    : t("Advanced coverage", "تغطية متقدمة")}
                </span>
              ))}
            </li>
          ))}
        </ul>
        {zones
          .filter((z) => z.geo_zones.every((g) => g.type === "country"))
          .map((z) => (
            <details key={z.id}>
              <summary>
                {t("Edit country coverage", "تعديل تغطية البلدان")} — {z.name}
              </summary>
              <form action={saveShipping} data-testid="zone-edit-form">
                {hidden("update_zone")}
                <input type="hidden" name="set_id" value={z.set.id} />
                <input type="hidden" name="zone_id" value={z.id} />
                {name(z.name)}
                <label>
                  {t(
                    "ISO country codes, comma-separated",
                    "رموز البلدان ISO مفصولة بفاصلة",
                  )}
                  <input
                    name="countries"
                    dir="ltr"
                    required
                    maxLength={500}
                    defaultValue={z.geo_zones
                      .map((g) => g.country_code)
                      .join(",")}
                  />
                </label>
                <p>
                  {t(
                    "This changes coverage for every shipping rate in this zone.",
                    "يغيّر هذا التغطية لجميع أسعار الشحن في هذه المنطقة.",
                  )}
                </p>
                {confirm}
                <MerchantSubmit>
                  {t("Save coverage", "حفظ التغطية")}
                </MerchantSubmit>
              </form>
            </details>
          ))}
        <details>
          <summary>
            {t("Add shipping fulfillment set", "إضافة مجموعة تنفيذ شحن")}
          </summary>
          <form action={saveShipping} data-testid="set-form">
            {hidden("set")}
            {name()}
            <label>
              {t("Stock location", "موقع المخزون")}
              <select name="location_id" required defaultValue="">
                <option disabled value="">
                  {t("Choose location", "اختر الموقع")}
                </option>
                {data.locations.map((l) => (
                  <option value={l.id} key={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            {confirm}
            <MerchantSubmit>{t("Add set", "إضافة المجموعة")}</MerchantSubmit>
          </form>
        </details>
        <details>
          <summary>{t("Add country zone", "إضافة منطقة بلدان")}</summary>
          <form action={saveShipping} data-testid="zone-form">
            {hidden("zone")}
            {name()}
            <label>
              {t("Fulfillment set", "مجموعة التنفيذ")}
              <select name="set_id" required defaultValue="">
                <option value="" disabled>
                  {t("Choose set", "اختر المجموعة")}
                </option>
                {sets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.location.name} / {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t(
                "ISO country codes, comma-separated (for example: sa,tr)",
                "رموز البلدان ISO مفصولة بفاصلة (مثلاً: sa,tr)",
              )}
              <input
                name="countries"
                required
                maxLength={500}
                dir="ltr"
                placeholder="sa,tr"
              />
            </label>
            <details>
              <summary>
                {t("Country code reference", "مرجع رموز البلدان")}
              </summary>
              <p>
                {data.countries
                  .map((c) => `${c.code.toUpperCase()} — ${c.name}`)
                  .join(" · ")}
              </p>
            </details>
            {confirm}
            <MerchantSubmit>{t("Add zone", "إضافة المنطقة")}</MerchantSubmit>
          </form>
        </details>
      </section>
      <section className="m-panel">
        <h2>{t("3. Flat shipping rates", "٣. أسعار الشحن الثابتة")}</h2>
        <p>
          {t(
            "Amounts use major currency units (15 means 15.00). Zero means free shipping. Existing advanced or carrier-calculated options are read-only here.",
            "تُدخل المبالغ بوحدة العملة الرئيسية (15 تعني 15.00). الصفر يعني شحناً مجانياً. الخيارات المتقدمة أو المحسوبة عبر شركة شحن للقراءة فقط هنا.",
          )}
        </p>
        {data.options.map((o) => (
          <details key={o.id}>
            <summary>
              {o.name} —{" "}
              {data.profiles.find((p) => p.id === o.shipping_profile_id)
                ?.name || o.shipping_profile_id}
            </summary>
            <p>
              {zones.find((z) => z.id === o.service_zone_id)?.name ||
                o.service_zone_id}{" "}
              · {o.provider_id}
            </p>
            {o.editable ? (
              <form action={saveShipping} data-testid="rate-edit-form">
                {hidden("update_rate")}
                <input type="hidden" name="option_id" value={o.id} />
                {name(o.name)}
                {prices(o.prices)}
                <label className="m-check">
                  <input
                    type="checkbox"
                    name="enabled"
                    defaultChecked={
                      !o.rules.some(
                        (r) =>
                          r.attribute === "enabled_in_store" &&
                          r.value === "false",
                      )
                    }
                  />
                  {t("Available in storefront", "متاح في المتجر")}
                </label>
                {confirm}
                <MerchantSubmit>{t("Save rate", "حفظ السعر")}</MerchantSubmit>
              </form>
            ) : (
              <p>
                {t(
                  "Advanced option — manage through native administration.",
                  "خيار متقدم — يُدار من لوحة الإدارة الأصلية.",
                )}
              </p>
            )}
          </details>
        ))}
        <details>
          <summary>{t("Create flat rate", "إنشاء سعر ثابت")}</summary>
          <form action={saveShipping} data-testid="rate-form">
            {hidden("rate")}
            {name()}
            <label>
              {t("Shipping profile", "ملف الشحن")}
              <select name="profile_id" required defaultValue="">
                <option value="" disabled>
                  {t("Choose profile", "اختر الملف")}
                </option>
                {data.profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Country zone", "منطقة البلدان")}
              <select name="zone_id" required defaultValue="">
                <option value="" disabled>
                  {t("Choose eligible zone", "اختر منطقة مؤهلة")}
                </option>
                {usableZones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.set.location.name} / {z.name}
                  </option>
                ))}
              </select>
            </label>
            {!usableZones.length && (
              <p className="m-help">
                {t(
                  "Link a stock location to the default channel and manual fulfillment first.",
                  "اربط موقع المخزون بقناة البيع الافتراضية والشحن اليدوي أولاً.",
                )}
              </p>
            )}
            {prices()}
            {confirm}
            <MerchantSubmit>{t("Create rate", "إنشاء السعر")}</MerchantSubmit>
          </form>
        </details>
      </section>
    </div>
  );
}
