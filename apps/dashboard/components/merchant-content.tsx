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
Object.assign(names, {
  products_title: ["Featured products heading", "عنوان المنتجات المختارة"],
  products_body: ["Featured products description", "وصف المنتجات المختارة"],
  why_title: ["Why section heading", "عنوان قسم المزايا"],
  why_body: ["Why section description", "وصف قسم المزايا"],
  why_alt: ["Why image alternative text", "وصف صورة المزايا"],
  help_title: ["Lifestyle heading", "عنوان قسم الاستخدام"],
  help_body: ["Lifestyle description", "وصف قسم الاستخدام"],
  help_alt: ["Lifestyle image alternative text", "وصف صورة الاستخدام"],
  help_points: [
    "Lifestyle bullet points (one per line)",
    "نقاط قسم الاستخدام — نقطة لكل سطر",
  ],
  about_title: ["About heading", "عنوان من نحن"],
  about_body: ["About story", "قصة العلامة"],
  footer_note: ["Footer note", "ملاحظة التذييل"],
});
for (let i = 1; i <= 4; i++) {
  names[`feature_${i}_title`] = [`Feature ${i} heading`, `عنوان الميزة ${i}`];
  names[`feature_${i}_body`] = [`Feature ${i} description`, `وصف الميزة ${i}`];
}
export function MerchantContent({
  initial,
  locale,
  products,
}: {
  initial: Record<string, string>;
  locale: "en" | "ar";
  products: { handle: string; title: string }[];
}) {
  const [state, action, pending] = useActionState(saveContent, {
    values: initial,
  });
  const [preview, setPreview] = useState(false);
  const ar = locale === "ar";
  return (
    <form action={action} className="m-panel m-content" aria-busy={pending}>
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
      <fieldset>
        <legend>
          {ar ? "أقسام الصفحة والتذييل" : "Homepage sections and footer"}
        </legend>
        <p>
          {ar
            ? "أقسام الرئيسية المتاحة: products,why,help,popular,showcase,journal. هذا يتحكّم بالإظهار فقط؛ ترتيب القالب ثابت. اختيار منتجات فارغ يبقي الاختيار الافتراضي."
            : "Home section keys: products,why,help,popular,showcase,journal. This controls visibility; theme order stays fixed. Empty featured handles retain the default selection."}
        </p>
        {[
          [
            "home_sections",
            ar ? "أقسام الرئيسية الظاهرة" : "Visible homepage sections",
          ],
          [
            "featured_handles",
            ar
              ? "معرّفات المنتجات المختارة — حتى ثلاثة بفواصل"
              : "Featured product handles — up to three, comma-separated",
          ],
          ...[1, 2, 3].map((i) => [
            `footer_links_${i}`,
            `${ar ? "روابط عمود التذييل" : "Footer column links"} ${i}`,
          ]),
        ].map(([key, label]) => (
          <label key={key} style={{ display: "grid", gap: 8, marginBlock: 12 }}>
            {label}
            <input
              name={key}
              defaultValue={state.values[key]}
              maxLength={300}
            />
          </label>
        ))}
        <p>
          {ar
            ? "روابط التذييل: home,shop,about,blog,contact,account,cart,checkout. اترك العمود فارغاً لإخفائه."
            : "Footer keys: home,shop,about,blog,contact,account,cart,checkout. Leave a column empty to hide it."}
        </p>
      </fieldset>
      <datalist id="published-product-handles">
        {products.map((p) => (
          <option key={p.handle} value={p.handle}>
            {p.title}
          </option>
        ))}
      </datalist>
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
                    : key === "hero_description" ||
                        key.includes("_body") ||
                        key === "help_points"
                      ? 1000
                      : 300
                }
              />
            </label>
          )),
        )}
      </div>
      <fieldset>
        <legend>
          {ar
            ? "صور الواجهة وعرض المنتجات"
            : "Hero and product showcase images"}
        </legend>
        <p>
          {ar
            ? "الصق روابط من مكتبة الصور. الخلفيات زخرفية؛ أوصاف الصور مطلوبة باللغتين. تستخدم الشرائح الأولى بحسب العدد المحدد."
            : "Paste URLs from the media library. Backgrounds are decorative; image descriptions are required in both languages. The first slides are used according to the count."}
        </p>
        <label>
          {ar ? "عدد الشرائح" : "Slide count"}
          <select name="slide_count" defaultValue={state.values.slide_count}>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </label>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <details key={i}>
            <summary>
              {ar ? "شريحة" : "Slide"} {i}
            </summary>
            <div style={{ display: "grid", gap: 12, paddingBlock: 16 }}>
              {Object.entries({
                product: ar
                  ? "معرّف منتج منشور — اختياري"
                  : "Published product handle — optional",
                name_en: ar ? "الاسم — الإنجليزية" : "Name — English",
                name_ar: ar ? "الاسم — العربية" : "Name — Arabic",
                image: ar ? "رابط صورة عرض المنتج" : "Showcase image URL",
                hero_image: ar ? "رابط صورة الواجهة" : "Hero product image URL",
                background: ar ? "رابط صورة الخلفية" : "Background image URL",
                alt_en: ar
                  ? "الوصف — الإنجليزية"
                  : "Alternative text — English",
                alt_ar: ar ? "الوصف — العربية" : "Alternative text — Arabic",
              }).map(([field, label]) => (
                <label key={field} style={{ display: "grid", gap: 6 }}>
                  {label}
                  <input
                    name={`slide_${i}_${field}`}
                    list={
                      field === "product"
                        ? "published-product-handles"
                        : undefined
                    }
                    defaultValue={state.values[`slide_${i}_${field}`]}
                    required={field !== "product"}
                    maxLength={300}
                  />
                </label>
              ))}
            </div>
          </details>
        ))}
      </fieldset>
      <fieldset>
        <legend>{ar ? "صور الأقسام" : "Section images"}</legend>
        {Object.entries({
          why_image: ar ? "صورة المزايا" : "Why image URL",
          help_image: ar
            ? "صورة الاستخدام الرئيسية"
            : "Lifestyle main image URL",
          help_image_2: ar ? "صورة زخرفية ثانية" : "Decorative image 2 URL",
          help_image_3: ar ? "صورة زخرفية ثالثة" : "Decorative image 3 URL",
        }).map(([key, label]) => (
          <label key={key} style={{ display: "grid", gap: 8, marginBlock: 12 }}>
            {label}
            <input
              name={key}
              defaultValue={state.values[key]}
              required
              maxLength={300}
            />
          </label>
        ))}
      </fieldset>
      <p>
        {ar
          ? "يمكن حفظ أهداف منتجات كمسودة قبل نشرها. للنشر، يجب أن تكون المنتجات منشورة ومرتبطة بقناة المتجر الافتراضية. ترك هدف الشريحة فارغاً يبقي رابط البحث."
          : "Product targets can be drafted before the products are ready. Publishing requires published products in the store default sales channel. An empty slide target keeps the search link."}
      </p>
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
