"use client";
import { useActionState, useState } from "react";
import { saveContent } from "../lib/content-actions";
const names: Record<string, [string, string]> = {
  home_title: ["Home heading", "عنوان الرئيسية"],
  hero_description: ["Hero description", "وصف الواجهة"],
  primary_cta: ["Shop button label", "نص زر التسوّق"],
  secondary_cta: ["About button label", "نص زر الاستكشاف"],
  privacy: ["Privacy policy", "سياسة الخصوصية"],
  terms: ["Terms", "الشروط"],
  shipping: ["Shipping policy", "سياسة الشحن"],
  returns: ["Returns policy", "سياسة الإرجاع"],
  seo_description: ["SEO description", "وصف محركات البحث"],
};
export function MerchantContent({
  initial,
  locale,
}: {
  initial: Record<string, string>;
  locale: "en" | "ar";
}) {
  const [state, action, pending] = useActionState(saveContent, {
    values: initial,
  });
  const [preview, setPreview] = useState(false);
  const ar = locale === "ar";
  return (
    <form action={action} className="m-panel" aria-busy={pending}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="_revision" value={state.values._revision} />
      <p>
        {ar
          ? "المسودات خاصة حتى النشر. المحتوى نص عادي؛ لا يُنفّذ HTML. السياسات الفارغة لا تظهر."
          : "Drafts remain private until published. Content is plain text, not executable HTML. Empty policies are hidden."}
      </p>
      {state.notice && (
        <p role={state.notice === "error" ? "alert" : "status"}>
          {state.notice === "error"
            ? ar
              ? "لم يتم الحفظ. راجع القيم أو أعد التحميل إذا تغيّر المحتوى في تبويب آخر."
              : "Not saved. Check values or reload if another tab changed content."
            : state.notice === "published"
              ? ar
                ? "نُشر المحتوى."
                : "Content published."
              : ar
                ? "حُفظت المسودة دون نشر."
                : "Draft saved without publishing."}
        </p>
      )}
      <label style={{ display: "grid", gap: 8 }}>
        {ar ? "ترتيب روابط التنقّل" : "Navigation order"}
        <input
          name="navigation"
          defaultValue={state.values.navigation}
          required
          maxLength={100}
        />
      </label>
      <p>
        {ar
          ? "مفاتيح مفصولة بفواصل: home,shop,about,blog,contact. رابط shop مطلوب."
          : "Comma-separated keys: home,shop,about,blog,contact. shop is required."}
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,320px),1fr))",
          gap: 20,
        }}
      >
        {Object.entries(names).flatMap(([key, labels]) =>
          ["en", "ar"].map((language) => (
            <label
              key={`${key}_${language}`}
              style={{ display: "grid", gap: 8 }}
            >
              {labels[ar ? 1 : 0]} — {language === "ar" ? "العربية" : "English"}
              <textarea
                name={`${key}_${language}`}
                dir={language === "ar" ? "rtl" : "ltr"}
                defaultValue={state.values[`${key}_${language}`]}
                rows={
                  ["privacy", "terms", "shipping", "returns"].includes(key)
                    ? 8
                    : 3
                }
                maxLength={
                  ["privacy", "terms", "shipping", "returns"].includes(key)
                    ? 20000
                    : key === "hero_description"
                      ? 1000
                      : 300
                }
              />
            </label>
          )),
        )}
      </div>
      <p>
        {ar
          ? "زرا الواجهة يقودان للتسوّق ومن نحن. إخفاء رابط من القائمة لا يحذف الصفحة."
          : "Hero buttons link to Shop and About. Hiding a navigation link does not delete the page."}
      </p>
      <button type="submit" name="_operation" value="save" disabled={pending}>
        {ar ? "حفظ مسودة" : "Save draft"}
      </button>{" "}
      <button
        type="submit"
        name="_operation"
        value="publish"
        disabled={pending}
      >
        {ar ? "نشر المحتوى" : "Publish content"}
      </button>{" "}
      <button
        type="button"
        onClick={() => setPreview(!preview)}
        aria-expanded={preview}
      >
        {ar ? "معاينة المسودة المحفوظة" : "Preview saved draft"}
      </button>
      {preview && (
        <section
          aria-label={
            ar ? "معاينة نص المسودة المحفوظة" : "Saved draft text preview"
          }
        >
          <h2>{state.values[`home_title_${locale}`]}</h2>
          <p style={{ whiteSpace: "pre-wrap" }}>
            {state.values[`hero_description_${locale}`]}
          </p>
          {["privacy", "terms", "shipping", "returns"].map((key) => (
            <div key={key}>
              <h3>{names[key][ar ? 1 : 0]}</h3>
              <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                {state.values[`${key}_${locale}`] || "—"}
              </p>
            </div>
          ))}
        </section>
      )}
    </form>
  );
}
