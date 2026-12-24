"use client";
import { useActionState, useEffect, useRef } from "react";
import { message } from "@bubbles/locale/merchant-messages";
import { currencyStep } from "../lib/merchant-validation";
import { createProduct, updateProduct } from "../lib/merchant-actions";
import type {
  ProductField,
  ProductFormState,
  ProductTextField,
} from "../lib/product-form-state";
export function MerchantProductEditor({
  locale,
  product,
  currency,
  initial,
  nativeTitle,
  nativeDescription,
}: {
  locale: "en" | "ar" | "tr";
  product?: string;
  currency: string;
  initial: Record<string, string>;
  nativeTitle?: string;
  nativeDescription?: string;
}) {
  const [state, action, pending] = useActionState(
    product ? updateProduct : createProduct,
    { attempt: 0, status: "idle", values: {}, fields: [] } as ProductFormState,
  );
  const notice = useRef<HTMLDivElement>(null);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  const labels: Record<ProductField, string> = {
    image: message(locale, "createProductImage"),
    title_ar: message(locale, "m0328"),
    title_en: message(locale, "m0329"),
    handle: message(locale, "m0330"),
    description_ar: message(locale, "m0332"),
    description_en: message(locale, "m0333"),
    sku: message(locale, "m0334"),
    price: message(locale, "dynamic2", { v0: currency.toUpperCase() }),
  };
  useEffect(() => {
    if (state.status === "idle") return;
    const url = new URL(location.href);
    url.searchParams.delete("saved");
    url.searchParams.delete("error");
    history.replaceState(null, "", url.pathname + url.search);
    notice.current?.focus();
  }, [state]);
  const meta = (key: string) => initial[key] || "";
  return (
    <form
      key={state.attempt}
      action={action}
      aria-busy={pending}
      className="m-panel m-product-form"
    >
      <input type="hidden" name="locale" value={locale} />
      {!product && <input type="hidden" name="currency" value={currency} />}
      {product && <input type="hidden" name="product" value={product} />}
      <h2 id="product-editor-title">{message(locale, "m0325")}</h2>
      {state.status !== "idle" && (
        <div
          ref={notice}
          tabIndex={-1}
          role="alert"
          className="m-notice"
          data-product-save-error
        >
          <p>
            {state.status === "validation"
              ? t(
                  "Check the marked fields. Your text is kept below.",
                  "راجع الحقول المحددة. النص محفوظ أدناه.",
                  "İşaretli alanları kontrol edin. Metniniz aşağıda korunmuştur.",
                )
              : state.status === "unconfirmed"
                ? t(
                    "The save result could not be confirmed. Check the product list or reopen this product before submitting again; it may already have been saved.",
                    "تعذر تأكيد نتيجة الحفظ. راجع قائمة المنتجات أو افتح هذا المنتج مجددًا قبل إعادة الإرسال؛ ربما تم حفظه بالفعل.",
                    "Kaydetme sonucu doğrulanamadı. Yeniden göndermeden önce ürün listesini kontrol edin veya bu ürünü yeniden açın; zaten kaydedilmiş olabilir.",
                  )
                : state.status === "unavailable"
                  ? t(
                      "Saving is unavailable. Your text is kept below. Check your connection and market/shipping settings before trying again.",
                      "الحفظ غير متاح. النص محفوظ أدناه. تحقق من الاتصال وإعدادات السوق والشحن قبل إعادة المحاولة.",
                      "Kaydetme kullanılamıyor. Metniniz aşağıda korunmuştur. Yeniden denemeden önce bağlantınızı ve pazar/gönderim ayarlarınızı kontrol edin.",
                    )
                  : t(
                      "The product could not be saved. Your text is kept below. Review the fields and check that the handle and SKU are not already in use.",
                      "تعذر حفظ المنتج. النص محفوظ أدناه. راجع الحقول وتأكد من عدم استخدام الرابط ورمز المنتج مسبقًا.",
                      "Ürün kaydedilemedi. Metniniz aşağıda korunmuştur. Alanları inceleyin; bağlantı adının ve SKU’nun kullanımda olmadığını kontrol edin.",
                    )}
          </p>
          {state.fields.length > 0 && (
            <ul>
              {state.fields.map((field) => (
                <li key={field}>
                  <a href={`#product-${field}`}>{labels[field]}</a>
                </li>
              ))}
            </ul>
          )}
          {state.fields.includes("image") && (
            <p>
              {t(
                "Choose one image no larger than 5 MiB.",
                "اختر صورة واحدة لا يتجاوز حجمها 5 ميبيبايت.",
                "Boyutu 5 MiB’ı geçmeyen tek bir görsel seçin.",
              )}
            </p>
          )}
          {state.imageSelected && (
            <p>
              {t(
                "Choose the image file again before retrying. Browsers cannot restore file selections.",
                "اختر ملف الصورة مجددًا قبل إعادة المحاولة؛ لا يمكن للمتصفح استعادة اختيار الملف.",
                "Yeniden denemeden önce görsel dosyasını tekrar seçin. Tarayıcı dosya seçimini geri yükleyemez.",
              )}
            </p>
          )}
          <a
            href={
              product ? `/${locale}/products/${product}` : `/${locale}/products`
            }
          >
            {t(
              "Check saved products",
              "مراجعة المنتجات المحفوظة",
              "Kaydedilmiş ürünleri kontrol et",
            )}
          </a>
        </div>
      )}
      <fieldset
        disabled={pending}
        className="m-product-fields"
        aria-labelledby="product-editor-title"
      >
        {!product && (
          <label>
            {message(locale, "createProductImage")}
            <input
              type="file"
              id="product-image"
              aria-invalid={state.fields.includes("image") || undefined}
              name="image"
              accept="image/jpeg,image/png,image/webp"
            />
            <span className="m-help">{message(locale, "m0268")}</span>
          </label>
        )}
        {meta("title_tr") && (
          <section className="m-content">
            <h3>{message(locale, "m0326")}</h3>
            <p lang="tr" dir="ltr">
              {meta("title_tr")}
            </p>
            <p lang="tr" dir="ltr" style={{ whiteSpace: "pre-wrap" }}>
              {meta("description_tr")}
            </p>
            <p>{message(locale, "m0327")}</p>
          </section>
        )}
        <div className="m-form-grid">
          {[
            {
              name: "title_ar",
              label: message(locale, "m0328"),
              value:
                meta("title_ar") || (meta("title_tr") ? "" : nativeTitle) || "",
              dir: "rtl",
            },
            {
              name: "title_en",
              label: message(locale, "m0329"),
              value: meta("title_en") || "",
              dir: "ltr",
            },
          ].map((f) => (
            <label key={f.name}>
              {f.label}
              <input
                name={f.name}
                dir={f.dir}
                id={`product-${f.name}`}
                aria-invalid={
                  state.fields.includes(f.name as ProductField) || undefined
                }
                defaultValue={
                  state.values[f.name as ProductTextField] ?? f.value
                }
                required
                maxLength={200}
              />
            </label>
          ))}
          <label className="m-full">
            {message(locale, "m0330")}
            <input
              id="product-handle"
              aria-invalid={state.fields.includes("handle") || undefined}
              name="handle"
              dir="ltr"
              defaultValue={state.values.handle ?? initial.handle ?? ""}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              required
              maxLength={150}
              aria-describedby="m-handle-help"
            />
            <small id="m-handle-help">{message(locale, "m0331")}</small>
          </label>
          <label>
            {message(locale, "m0332")}
            <textarea
              id="product-description_ar"
              aria-invalid={
                state.fields.includes("description_ar") || undefined
              }
              name="description_ar"
              rows={5}
              dir="rtl"
              maxLength={5000}
              defaultValue={
                state.values.description_ar ??
                (meta("description_ar") ||
                  (meta("title_tr") ? "" : nativeDescription) ||
                  "")
              }
            />
          </label>
          <label>
            {message(locale, "m0333")}
            <textarea
              id="product-description_en"
              aria-invalid={
                state.fields.includes("description_en") || undefined
              }
              name="description_en"
              rows={5}
              dir="ltr"
              maxLength={5000}
              defaultValue={
                state.values.description_en ?? meta("description_en")
              }
            />
          </label>
          {!product && (
            <>
              <label>
                {message(locale, "m0334")}
                <input
                  id="product-sku"
                  defaultValue={state.values.sku || ""}
                  aria-invalid={state.fields.includes("sku") || undefined}
                  name="sku"
                  dir="ltr"
                  required
                  maxLength={100}
                  pattern="[a-zA-Z0-9ÇĞİÖŞÜçğıöşü_\-]+"
                />
              </label>
              <label>
                {message(locale, "dynamic2", { v0: currency.toUpperCase() })}
                <input
                  type="number"
                  id="product-price"
                  defaultValue={state.values.price || ""}
                  aria-invalid={state.fields.includes("price") || undefined}
                  name="price"
                  min={0}
                  max={1000000}
                  step={currencyStep(currency)}
                  required
                  dir="ltr"
                />
              </label>
              <p className="m-full m-notice">{message(locale, "m0335")}</p>
            </>
          )}
        </div>
        <button
          type="submit"
          className="m-button"
          disabled={pending}
          aria-busy={pending}
        >
          {pending
            ? t("Saving…", "جارٍ الحفظ…", "Kaydediliyor…")
            : product
              ? message(locale, "m0336")
              : message(locale, "m0291")}
        </button>
      </fieldset>
    </form>
  );
}
