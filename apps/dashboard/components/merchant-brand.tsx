"use client";
import { useActionState, useState } from "react";
import { saveBrand } from "../lib/brand-actions";
const labels: Record<string, [string, string]> = {
  name_en: ["Store name — English", "اسم المتجر — الإنجليزية"],
  name_ar: ["Store name — Arabic", "اسم المتجر — العربية"],
  description_en: ["Description — English", "الوصف — الإنجليزية"],
  description_ar: ["Description — Arabic", "الوصف — العربية"],
  logo: ["Dark logo URL", "رابط الشعار الداكن"],
  logo_light: ["Light logo URL", "رابط الشعار الفاتح"],
  favicon: ["Favicon URL", "رابط أيقونة الموقع"],
  email: ["Contact email", "البريد الإلكتروني"],
  phone: ["Phone", "الهاتف"],
  address_en: ["Address — English", "العنوان — الإنجليزية"],
  address_ar: ["Address — Arabic", "العنوان — العربية"],
  instagram: ["Instagram URL", "رابط إنستغرام"],
  default_locale: ["Default language", "اللغة الافتراضية"],
  locales: ["Enabled languages", "اللغات المفعّلة"],
  foam: ["Background", "الخلفية"],
  aqua: ["Soft surface", "السطح الفاتح"],
  mint: ["Primary", "اللون الأساسي"],
  periwinkle: ["Secondary", "اللون الثانوي"],
  apricot: ["Accent", "لون التمييز"],
  ink: ["Text", "النص"],
};
function contrast(a: string, b: string) {
  const luminance = (hex: string) => {
    const c = hex
      .replace("#", "")
      .match(/../g)
      ?.map((v) => parseInt(v, 16) / 255)
      .map((v) =>
        v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
      ) || [0, 0, 0];
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function MerchantBrand({
  initial,
  locale,
}: {
  initial: Record<string, string>;
  locale: "en" | "ar";
}) {
  const [state, action, pending] = useActionState(saveBrand, {
    values: initial,
  });
  const ar = locale === "ar";
  const [palette, setPalette] = useState(initial);
  const pairs = [
    ["ink", "foam"],
    ["ink", "aqua"],
    ["foam", "mint"],
    ["foam", "periwinkle"],
    ["ink", "apricot"],
  ];
  const failures = pairs.filter(
    ([a, b]) => contrast(palette[a], palette[b]) < 4.5,
  );

  return (
    <form action={action} className="m-panel" aria-busy={pending}>
      <input type="hidden" name="locale" value={locale} />
      <input
        type="hidden"
        name="_revision"
        value={state.values._revision || ""}
      />
      <p>
        {ar
          ? "إعدادات عامة لكل المتجر. استخدم روابط HTTPS أو مسارات صور محلية. لا تدخل كلمات مرور أو مفاتيح دفع."
          : "Public store settings. Use HTTPS image URLs or local asset paths. Never enter passwords or payment keys."}
      </p>
      {state.notice && (
        <p role={state.notice === "saved" ? "status" : "alert"}>
          {state.notice === "saved"
            ? ar
              ? "حُفظت الإعدادات."
              : "Settings saved."
            : ar
              ? "لم يتم الحفظ. راجع الحقول والروابط ثم حاول مجدداً."
              : "Not saved. Check fields and URLs. If another tab changed settings, reload before retrying."}
        </p>
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,280px),1fr))",
          gap: 20,
        }}
      >
        {Object.entries(labels).map(([key, label]) => (
          <label key={key} style={{ display: "grid", gap: 8 }}>
            {label[ar ? 1 : 0]}
            {key === "default_locale" || key === "locales" ? (
              <select name={key} defaultValue={state.values[key]}>
                {(key === "locales" ? ["en", "ar", "en,ar"] : ["en", "ar"]).map(
                  (v) => (
                    <option key={v} value={v}>
                      {v === "en,ar"
                        ? "English + العربية"
                        : v === "ar"
                          ? "العربية"
                          : "English"}
                    </option>
                  ),
                )}
              </select>
            ) : (
              <input
                name={key}
                onChange={(event) =>
                  setPalette((previous) => ({
                    ...previous,
                    [key]: event.target.value,
                  }))
                }
                defaultValue={state.values[key]}
                maxLength={key.startsWith("description") ? 1000 : 300}
                type={
                  [
                    "foam",
                    "aqua",
                    "mint",
                    "periwinkle",
                    "apricot",
                    "ink",
                  ].includes(key)
                    ? "color"
                    : key === "email"
                      ? "email"
                      : "text"
                }
                required={["name_en", "name_ar", "logo", "favicon"].includes(
                  key,
                )}
              />
            )}
          </label>
        ))}
      </div>
      <div role="status" aria-live="polite">
        {failures.length > 0 && (
          <p>
            {ar
              ? "تحذير: أزواج الألوان التالية أقل من تباين 4.5:1 للنصوص العادية: "
              : "Warning: these color pairs are below 4.5:1 contrast for normal text: "}
            {failures.map((p) => p.join(" / ")).join(", ")}
          </p>
        )}
      </div>
      <p>
        {ar
          ? "تؤثر اللغات المفعّلة في مسارات واجهة المتجر فقط؛ تبقى لوحة الإدارة ثنائية اللغة."
          : "Enabled languages apply to storefront routes; the dashboard remains bilingual."}
      </p>
      <button type="submit" disabled={pending}>
        {pending
          ? ar
            ? "جارٍ الحفظ…"
            : "Saving…"
          : ar
            ? "حفظ هوية المتجر"
            : "Save store branding"}
      </button>
    </form>
  );
}
