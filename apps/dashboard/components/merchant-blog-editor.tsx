"use client";
import { message } from "@bubbles/locale/merchant-messages";
import {
  useActionState,
  useState,
  useEffect,
  useRef,
  type ChangeEvent,
} from "react";
import { saveBlog, type BlogState } from "../lib/blog-actions";
export function MerchantBlogEditor({
  id,
  locale,
  initial,
}: {
  id: string;
  locale: "ar" | "en" | "tr";
  initial: BlogState;
}) {
  const [state, action, pending] = useActionState(saveBlog, initial);
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.notice) notice.current?.focus();
  }, [state]);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;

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
  const contentLocale = ar ? "ar" : "en";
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
          ? message(locale, "m0013") +
            ` · /${contentLocale}/blog/${state.publishedSlug}`
          : message(locale, "m0030")}
        {dirty ? message(locale, "m0031") : ""}
      </p>
      <p>{message(locale, "m0032")}</p>
      {state.notice && (
        <div
          ref={notice}
          tabIndex={-1}
          data-blog-notice={state.notice}
          role={
            ["error", "invalid", "conflict", "unconfirmed"].includes(
              state.notice,
            )
              ? "alert"
              : "status"
          }
          className="m-notice"
        >
          <p>
            {state.notice === "unconfirmed"
              ? t(
                  "The save result could not be confirmed. Your text is kept here. Check the saved article in a separate tab before retrying; the change may already have been applied.",
                  "تعذر تأكيد نتيجة الحفظ. النص محفوظ هنا. تحقق من المقال المحفوظ في علامة تبويب منفصلة قبل المحاولة مجددًا؛ ربما طُبق التغيير بالفعل.",
                  "Kaydetme sonucu doğrulanamadı. Metniniz burada korunmuştur. Yeniden denemeden önce kaydedilmiş makaleyi ayrı bir sekmede kontrol edin; değişiklik uygulanmış olabilir.",
                )
              : state.notice === "conflict"
                ? message(locale, "m0033")
                : ["error", "invalid"].includes(state.notice)
                  ? message(locale, "m0034")
                  : state.notice === "published"
                    ? message(locale, "m0035")
                    : state.notice === "unpublished"
                      ? message(locale, "m0036")
                      : message(locale, "m0037")}
          </p>
          {!!state.fields?.length && (
            <ul>
              {state.fields.map((key) => (
                <li key={key}>
                  <a href={`#blog-${key}`}>
                    {key === "slug"
                      ? message(locale, "m0038")
                      : key === "cover"
                        ? message(locale, "m0045")
                        : (key.startsWith("title_")
                            ? message(locale, "m0040")
                            : key.startsWith("body_")
                              ? message(locale, "m0044")
                              : key.startsWith("excerpt_")
                                ? message(locale, "m0041")
                                : key.startsWith("author_")
                                  ? message(locale, "m0042")
                                  : key.startsWith("seo_")
                                    ? message(locale, "m0043")
                                    : message(locale, "m0048")) +
                          " · " +
                          (key.endsWith("_ar") ? "العربية" : "English")}
                  </a>
                </li>
              ))}
            </ul>
          )}
          {["error", "invalid", "conflict", "unconfirmed"].includes(
            state.notice,
          ) && (
            <a href={`/${locale}/blog/${id}`} target="_blank" rel="noreferrer">
              {t(
                "Check saved article (new tab)",
                "مراجعة المقال المحفوظ (علامة تبويب جديدة)",
                "Kaydedilmiş makaleyi kontrol et (yeni sekme)",
              )}
            </a>
          )}
        </div>
      )}
      <label>
        {message(locale, "m0038")}
        <input
          name="slug"
          id="blog-slug"
          aria-invalid={state.fields?.includes("slug") || undefined}
          disabled={pending}
          value={values.slug || ""}
          onChange={updateField}
          maxLength={160}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          dir="ltr"
        />
        <small>{message(locale, "m0039")}</small>
      </label>
      <div className="m-form-grid">
        {(["en", "ar"] as const).map((lang) => (
          <fieldset key={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
            <legend>{lang === "ar" ? "العربية" : "English"}</legend>
            {[
              ["title", message(locale, "m0040"), 160],
              ["excerpt", message(locale, "m0041"), 500],
              ["author", message(locale, "m0042"), 160],
              ["seo", message(locale, "m0043"), 320],
              ["body", message(locale, "m0044"), 40000],
            ].map(([key, label, max]) => (
              <label key={key}>
                {label}
                {key === "body" || key === "excerpt" ? (
                  <textarea
                    name={`${key}_${lang}`}
                    id={`blog-${key}_${lang}`}
                    aria-invalid={
                      state.fields?.includes(`${key}_${lang}`) || undefined
                    }
                    rows={key === "body" ? 16 : 3}
                    maxLength={Number(max)}
                    onChange={updateField}
                    disabled={pending}
                    value={values[`${key}_${lang}`] || ""}
                  />
                ) : (
                  <input
                    name={`${key}_${lang}`}
                    id={`blog-${key}_${lang}`}
                    aria-invalid={
                      state.fields?.includes(`${key}_${lang}`) || undefined
                    }
                    maxLength={Number(max)}
                    onChange={updateField}
                    disabled={pending}
                    value={values[`${key}_${lang}`] || ""}
                  />
                )}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      <label>
        {message(locale, "m0045")}
        <input
          name="cover"
          id="blog-cover"
          aria-invalid={state.fields?.includes("cover") || undefined}
          maxLength={2000}
          value={values.cover || ""}
          onChange={updateField}
          disabled={pending}
          dir="ltr"
        />
        <small>{message(locale, "m0046")}</small>
        <a href={`/${locale}/media`} target="_blank" rel="noreferrer">
          {message(locale, "m0047")}
        </a>
      </label>
      <div className="m-form-grid">
        {(["en", "ar"] as const).map((lang) => (
          <label key={lang}>
            {message(locale, "m0048")} · {lang === "ar" ? "العربية" : "English"}
            <input
              name={`alt_${lang}`}
              id={`blog-alt_${lang}`}
              aria-invalid={state.fields?.includes(`alt_${lang}`) || undefined}
              maxLength={300}
              dir={lang === "ar" ? "rtl" : "ltr"}
              value={values[`alt_${lang}`] || ""}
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
        {message(locale, "m0049")}
      </button>
      {preview && (
        <article className="m-panel">
          <h2>
            {values[`title_${contentLocale}`] || message(locale, "m0050")}
          </h2>
          <p>{values[`excerpt_${contentLocale}`]}</p>
          <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {values[`body_${contentLocale}`]}
          </div>
          <small>{message(locale, "m0051")}</small>
        </article>
      )}
      <button
        className="m-button"
        name="operation"
        value="save"
        disabled={pending}
      >
        {message(locale, "m0052")}
      </button>
      <label className="m-check">
        <input type="checkbox" name="confirm" disabled={pending} />
        {message(locale, "m0053")}
      </label>
      <div className="m-form-grid">
        <button
          className="m-button"
          name="operation"
          value="publish"
          disabled={pending}
        >
          {message(locale, "m0054")}
        </button>
        <button
          className="m-button m-outline"
          name="operation"
          value="unpublish"
          formNoValidate
          disabled={pending || !state.publishedSlug}
        >
          {message(locale, "m0055")}
        </button>
      </div>
    </form>
  );
}
