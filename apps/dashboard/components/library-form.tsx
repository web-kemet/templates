"use client";
import { message } from "@bubbles/locale/merchant-messages";
import { useActionState, useEffect, useRef } from "react";
import { saveLibrary, type LibraryState } from "../lib/library-actions";
export function LibraryForm({
  revision,
  locale,
  asset,
}: {
  revision: string;
  locale: "en" | "ar" | "tr";
  asset?: { id: string; alt_en: string; alt_ar: string };
}) {
  const [state, action, pending] = useActionState(saveLibrary, {
    values: {
      _revision: revision,
      alt_en: asset?.alt_en || "",
      alt_ar: asset?.alt_ar || "",
    },
  } as LibraryState);
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.notice) notice.current?.focus();
  }, [state]);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  const ar = locale === "ar";
  return (
    <form
      key={state.attempt || 0}
      action={action}
      data-library-form={asset ? "update" : "upload"}
      aria-busy={pending}
      style={{ display: "grid", gap: 12 }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="_revision" value={state.values._revision} />
      <input
        type="hidden"
        name="operation"
        value={asset ? "update" : "upload"}
      />
      {asset && <input type="hidden" name="id" value={asset.id} />}
      {state.notice && (
        <div
          ref={notice}
          tabIndex={-1}
          data-library-notice={state.notice}
          role={state.notice === "saved" ? "status" : "alert"}
        >
          <p>
            {state.notice === "saved"
              ? message(locale, "m0022")
              : state.notice === "unconfirmed"
                ? t(
                    "The save result could not be confirmed. Check the media library in a new tab before retrying; the image or descriptions may already have been saved.",
                    "تعذر تأكيد نتيجة الحفظ. راجع مكتبة الوسائط في علامة تبويب جديدة قبل المحاولة مجددًا؛ ربما حُفظت الصورة أو الأوصاف بالفعل.",
                    "Kaydetme sonucu doğrulanamadı. Yeniden denemeden önce medya kütüphanesini yeni sekmede kontrol edin; görsel veya açıklamalar zaten kaydedilmiş olabilir.",
                  )
                : state.notice === "conflict"
                  ? t(
                      "The library changed. Your descriptions are kept below. Copy them before reloading the library.",
                      "تغيرت المكتبة. الأوصاف محفوظة أدناه. انسخها قبل إعادة تحميل المكتبة.",
                      "Kütüphane değişti. Açıklamalarınız aşağıda korunmuştur. Kütüphaneyi yenilemeden önce kopyalayın.",
                    )
                  : message(locale, "m0023")}
          </p>
          {!asset && state.notice !== "saved" && (
            <p>
              {t(
                "Select the image again before retrying. Use JPEG, PNG or WebP, up to 5 MiB and 20 megapixels. Your descriptions are kept below.",
                "اختر الصورة مجددًا قبل المحاولة. استخدم JPEG أو PNG أو WebP بحد أقصى 5 MiB و20 ميغابكسل. الأوصاف محفوظة أدناه.",
                "Yeniden denemeden önce görseli tekrar seçin. En fazla 5 MiB ve 20 megapiksel JPEG, PNG veya WebP kullanın. Açıklamalarınız aşağıda korunmuştur.",
              )}
            </p>
          )}
          {state.notice !== "saved" && (
            <a href={`/${locale}/media`} target="_blank" rel="noreferrer">
              {t(
                "Check saved media (new tab)",
                "مراجعة الوسائط المحفوظة (علامة تبويب جديدة)",
                "Kaydedilmiş medyayı kontrol et (yeni sekme)",
              )}
            </a>
          )}
        </div>
      )}
      <fieldset
        disabled={pending}
        className="m-product-fields"
        aria-label={
          asset
            ? t("Image descriptions", "أوصاف الصورة", "Görsel açıklamaları")
            : t("Upload image", "رفع صورة", "Görsel yükle")
        }
      >
        {!asset && (
          <label>
            {message(locale, "m0024")}
            <input
              type="file"
              name="image"
              accept="image/jpeg,image/png,image/webp"
              required
            />
          </label>
        )}
        <label>
          {message(locale, "m0025")}
          <input
            name="alt_en"
            defaultValue={state.values.alt_en}
            required
            maxLength={300}
          />
        </label>
        <label>
          {message(locale, "m0026")}
          <input
            name="alt_ar"
            dir="rtl"
            defaultValue={state.values.alt_ar}
            required
            maxLength={300}
          />
        </label>
        <button type="submit" disabled={pending}>
          {pending
            ? message(locale, "m0027")
            : asset
              ? message(locale, "m0028")
              : message(locale, "m0029")}
        </button>
      </fieldset>
    </form>
  );
}
