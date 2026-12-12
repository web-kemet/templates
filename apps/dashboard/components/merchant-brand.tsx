"use client";
import { useActionState } from "react";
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
  return (
    <form action={action} className="m-panel" aria-busy={pending}>
      <input type="hidden" name="locale" value={locale} />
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
              : "Not saved. Check fields and URLs, then retry."}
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
      <p>
        {ar
          ? "اختيار لغة واحدة لا يخفي المسارات الأخرى بعد. معاينة التباين مطلوبة عند تعديل الألوان."
          : "Single-language routing is not enforced yet. Review contrast after changing colors."}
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
