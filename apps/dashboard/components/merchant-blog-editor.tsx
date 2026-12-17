"use client";
import { useActionState, useState, useEffect, type ChangeEvent } from "react";
import { saveBlog, type BlogState } from "../lib/blog-actions";
export function MerchantBlogEditor({
  id,
  locale,
  initial,
}: {
  id: string;
  locale: "ar" | "en";
  initial: BlogState;
}) {
  const [state, action, pending] = useActionState(saveBlog, initial);
  const [values, setValues] = useState(state.values);
  const [dirty, setDirty] = useState(() =>
    Object.keys(state.values).some(
      (key) => state.values[key] !== state.savedValues[key],
    ),
  );
  const updateField = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const next = { ...values, [event.target.name]: event.target.value };
    setValues(next);
    setDirty(
      Object.keys(next).some((key) => next[key] !== state.savedValues[key]),
    );
  };
  useEffect(() => {
    setValues(state.values);
    setDirty(
      Object.keys(state.values).some(
        (key) => state.values[key] !== state.savedValues[key],
      ),
    );
  }, [state]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const [preview, setPreview] = useState(false);
  const ar = locale === "ar";
  const t = (en: string, a: string) => (ar ? a : en);
  return (
    <form
      action={action}
      className="m-panel m-content m-shipping"
      aria-busy={pending}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="locale" value={locale} />
      <p role="status" style={{ overflowWrap: "anywhere" }}>
        {state.publishedSlug
          ? t("Published", "منشور") +
            ` · /${locale}/blog/${state.publishedSlug}`
          : t("Draft — not public", "مسودة — غير منشورة")}
        {dirty ? t(" · Unsaved edits", " · تعديلات غير محفوظة") : ""}
      </p>
      <p>
        {t(
          "Save draft keeps the public article unchanged. Publish replaces its public snapshot. Changing a published slug changes its URL; old URLs will return not found. Unpublish keeps the saved draft; unsaved edits remain in this form.",
          "حفظ المسودة لا يغيّر المقال المنشور. النشر يستبدل نسخته العامة. تغيير الرابط المنشور يغيّر عنوان المقال؛ وتصبح الروابط القديمة غير موجودة. إلغاء النشر يبقي المسودة المحفوظة والتعديلات غير المحفوظة في النموذج.",
        )}
      </p>
      {state.notice && (
        <p
          role={
            ["error", "invalid", "conflict"].includes(state.notice)
              ? "alert"
              : "status"
          }
          className="m-notice"
        >
          {state.notice === "conflict"
            ? t(
                "Article changed or slug already published. Your edits are preserved. Copy your work before reloading.",
                "تغيّر المقال أو الرابط منشور بالفعل. تعديلاتك محفوظة في النموذج. انسخ عملك قبل إعادة التحميل.",
              )
            : ["error", "invalid"].includes(state.notice)
              ? t(
                  "Could not save. Check values, confirmation and slug uniqueness. If another editor saved, copy your work then reload.",
                  "تعذّر الحفظ. تحقق من القيم والتأكيد وعدم تكرار الرابط. إذا عدّل مستخدم آخر المقال، انسخ عملك ثم أعد التحميل.",
                )
              : state.notice === "published"
                ? t("Article published.", "تم نشر المقال.")
                : state.notice === "unpublished"
                  ? t(
                      "Article removed from public view; draft preserved.",
                      "أُخفي المقال عن الجمهور مع حفظ المسودة.",
                    )
                  : t("Draft saved.", "تم حفظ المسودة.")}
        </p>
      )}
      <label>
        {t("URL slug", "اسم الرابط")}
        <input
          name="slug"
          value={values.slug}
          onChange={updateField}
          disabled={pending}
          maxLength={160}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          dir="ltr"
        />
        <small>
          {t(
            "Lowercase English letters, numbers and hyphens. Required to publish.",
            "حروف إنجليزية صغيرة وأرقام وشرطات. مطلوب للنشر.",
          )}
        </small>
      </label>
      <div className="m-form-grid">
        {(["en", "ar"] as const).map((lang) => (
          <fieldset key={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
            <legend>{lang === "ar" ? "العربية" : "English"}</legend>
            {[
              ["title", t("Title", "العنوان"), 160],
              ["excerpt", t("Summary", "الملخص"), 500],
              ["author", t("Author (optional)", "الكاتب (اختياري)"), 160],
              [
                "seo",
                t("SEO description (optional)", "وصف محركات البحث (اختياري)"),
                320,
              ],
              [
                "body",
                t(
                  "Article body — plain-text paragraphs",
                  "نص المقال — فقرات نصية",
                ),
                40000,
              ],
            ].map(([key, label, max]) => (
              <label key={key}>
                {label}
                {key === "body" || key === "excerpt" ? (
                  <textarea
                    name={`${key}_${lang}`}
                    rows={key === "body" ? 16 : 3}
                    maxLength={Number(max)}
                    onChange={updateField}
                    disabled={pending}
                    value={values[`${key}_${lang}`]}
                  />
                ) : (
                  <input
                    name={`${key}_${lang}`}
                    maxLength={Number(max)}
                    onChange={updateField}
                    disabled={pending}
                    value={values[`${key}_${lang}`]}
                  />
                )}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      <label>
        {t("Cover image URL", "رابط صورة الغلاف")}
        <input
          name="cover"
          maxLength={2000}
          value={values.cover}
          onChange={updateField}
          disabled={pending}
          dir="ltr"
        />
        <small>
          {t(
            "Copy a URL from the media library. Optional; both alt texts are required when a cover is used.",
            "انسخ الرابط من مكتبة الصور. الصورة اختيارية؛ وعند استخدامها يلزم وصفها باللغتين.",
          )}
        </small>
        <a href={`/${locale}/media`} target="_blank" rel="noreferrer">
          {t("Open media library", "فتح مكتبة الصور")}
        </a>
      </label>
      <div className="m-form-grid">
        {(["en", "ar"] as const).map((lang) => (
          <label key={lang}>
            {t("Cover alternative text", "وصف صورة الغلاف")} ·{" "}
            {lang === "ar" ? "العربية" : "English"}
            <input
              name={`alt_${lang}`}
              maxLength={300}
              dir={lang === "ar" ? "rtl" : "ltr"}
              value={values[`alt_${lang}`]}
              onChange={updateField}
              disabled={pending}
            />
          </label>
        ))}
      </div>
      <button
        className="m-button m-outline"
        type="button"
        onClick={() => setPreview(!preview)}
        aria-expanded={preview}
      >
        {t("Toggle current text preview", "عرض/إخفاء معاينة النص الحالي")}
      </button>
      {preview && (
        <article className="m-panel">
          <h2>
            {values[`title_${locale}`] ||
              t("Untitled draft", "مسودة دون عنوان")}
          </h2>
          <p>{values[`excerpt_${locale}`]}</p>
          <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {values[`body_${locale}`]}
          </div>
          <small>
            {t(
              "Current form text — not saved or published by previewing. Not a full storefront preview.",
              "نص النموذج الحالي — المعاينة لا تحفظ ولا تنشر. ليست معاينة كاملة للمتجر.",
            )}
          </small>
        </article>
      )}
      <button
        className="m-button"
        name="operation"
        value="save"
        disabled={pending}
      >
        {t("Save draft", "حفظ المسودة")}
      </button>
      <label className="m-check">
        <input type="checkbox" name="confirm" disabled={pending} />
        {t(
          "I confirm publishing or unpublishing this article.",
          "أؤكد نشر هذا المقال أو إلغاء نشره.",
        )}
      </label>
      <div className="m-form-grid">
        <button
          className="m-button"
          name="operation"
          value="publish"
          disabled={pending}
        >
          {t("Publish article", "نشر المقال")}
        </button>
        <button
          className="m-button m-outline"
          name="operation"
          value="unpublish"
          formNoValidate
          disabled={pending || !state.publishedSlug}
        >
          {t("Unpublish (keep draft)", "إلغاء النشر (مع حفظ المسودة)")}
        </button>
      </div>
    </form>
  );
}
