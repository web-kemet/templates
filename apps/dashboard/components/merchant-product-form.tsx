import {
  currencyStep,
  needsStorefrontTranslations,
} from "../lib/merchant-validation";
import { defaultCurrency } from "../lib/medusa-admin";
import type { AdminProduct } from "../lib/medusa-admin";
import {
  createProduct,
  updateProduct,
  productStatus,
  deleteProduct,
} from "../lib/merchant-actions";
import { MerchantSubmit } from "./merchant-submit";
export async function ProductForm({
  locale,
  product,
}: {
  locale: "ar" | "en";
  product?: AdminProduct;
}) {
  const ar = locale === "ar";
  let currency = "";
  if (!product) {
    try {
      currency = await defaultCurrency();
    } catch {
      return (
        <p role="alert" className="m-notice">
          {ar
            ? "جهّز السوق الافتراضي قبل إضافة أسعار المنتجات."
            : "Configure a default market before adding product prices."}{" "}
          <a href={`/${locale}/commerce`}>
            {ar ? "إعداد الأسواق" : "Market settings"}
          </a>
        </p>
      );
    }
  }
  const meta = (key: string) =>
    typeof product?.metadata?.[key] === "string"
      ? String(product.metadata[key])
      : "";
  return (
    <form
      action={product ? updateProduct : createProduct}
      className="m-panel m-product-form"
    >
      <input type="hidden" name="locale" value={locale} />
      {!product && <input type="hidden" name="currency" value={currency} />}
      {product && <input type="hidden" name="product" value={product.id} />}
      <h2>{ar ? "معلومات المنتج" : "Product information"}</h2>
      {meta("title_tr") && (
        <section className="m-content">
          <h3>
            {ar
              ? "النص التركي الأصلي — غير مترجم"
              : "Original Turkish text — not translated"}
          </h3>
          <p lang="tr" dir="ltr">
            {meta("title_tr")}
          </p>
          <p lang="tr" dir="ltr" style={{ whiteSpace: "pre-wrap" }}>
            {meta("description_tr")}
          </p>
          <p>
            {ar
              ? "أدخل العنوانين بالإنجليزية والعربية قبل النشر. تُحفظ النصوص التركية الأصلية دون استبدال."
              : "Supply English and Arabic titles before publishing. The original Turkish source is retained without relabeling it."}
          </p>
        </section>
      )}
      <div className="m-form-grid">
        {[
          {
            name: "title_ar",
            label: ar ? "الاسم بالعربية" : "Arabic title",
            value:
              meta("title_ar") ||
              (meta("title_tr") ? "" : product?.title) ||
              "",
            dir: "rtl",
          },
          {
            name: "title_en",
            label: ar ? "الاسم بالإنجليزية" : "English title",
            value: meta("title_en") || "",
            dir: "ltr",
          },
        ].map((f) => (
          <label key={f.name}>
            {f.label}
            <input
              name={f.name}
              dir={f.dir}
              defaultValue={f.value}
              required
              maxLength={200}
            />
          </label>
        ))}
        <label className="m-full">
          {ar ? "رابط المنتج" : "Product handle"}
          <input
            name="handle"
            dir="ltr"
            defaultValue={product?.handle || ""}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            required
            maxLength={150}
            aria-describedby="m-handle-help"
          />
          <small id="m-handle-help">
            {ar
              ? "أحرف إنجليزية صغيرة وأرقام وشرطات فقط. تغييره يغيّر رابط المنتج."
              : "Lowercase letters, numbers and hyphens only. Changing this changes the product URL."}
          </small>
        </label>
        <label>
          {ar ? "الوصف بالعربية" : "Arabic description"}
          <textarea
            name="description_ar"
            rows={5}
            dir="rtl"
            maxLength={5000}
            defaultValue={
              meta("description_ar") ||
              (meta("title_tr") ? "" : product?.description) ||
              ""
            }
          />
        </label>
        <label>
          {ar ? "الوصف بالإنجليزية" : "English description"}
          <textarea
            name="description_en"
            rows={5}
            dir="ltr"
            maxLength={5000}
            defaultValue={meta("description_en")}
          />
        </label>
        {!product && (
          <>
            <label>
              {ar ? "رمز المنتج" : "SKU"}
              <input
                name="sku"
                dir="ltr"
                required
                maxLength={100}
                pattern="[a-zA-Z0-9ÇĞİÖŞÜçğıöşü_\-]+"
              />
            </label>
            <label>
              {ar
                ? `السعر الأولي (${currency.toUpperCase()})`
                : `Initial price (${currency.toUpperCase()})`}
              <input
                type="number"
                name="price"
                min={0}
                max={1000000}
                step={currencyStep(currency)}
                required
                dir="ltr"
              />
            </label>
            <p className="m-full m-notice">
              {ar
                ? "يُنشأ المنتج مسودة بخيار واحد وتتبع مخزون مفعّل دون رصيد. أضف المخزون من صفحة الخيار بعد إنشاء المسودة؛ النشر وحده لا يجعله قابلاً للشراء. تُربط المسودة بقناة المبيعات الافتراضية وملف الشحن الافتراضي."
                : "Created as a draft with one variant, inventory tracking enabled and no stock. Add stock from the variant section after creation; publishing alone does not make it purchasable. The draft uses the default sales channel and shipping profile."}
            </p>
          </>
        )}
      </div>
      <MerchantSubmit>
        {product
          ? ar
            ? "حفظ المعلومات"
            : "Save information"
          : ar
            ? "إنشاء المسودة"
            : "Create draft"}
      </MerchantSubmit>
    </form>
  );
}
export function ProductLifecycle({
  product,
  locale,
}: {
  product: AdminProduct;
  locale: "ar" | "en";
}) {
  const ar = locale === "ar";
  return (
    <div className="m-lifecycle">
      <section className="m-panel">
        <h2>{ar ? "حالة النشر" : "Publication"}</h2>
        <p>
          {ar
            ? "النشر يُظهر المنتج في كتالوج المتجر. تحقّق من المحتوى والسعر والمخزون قبل النشر."
            : "Publishing exposes the product in the storefront catalog. Check content, price and stock first."}
        </p>
        {product.status !== "published" &&
        needsStorefrontTranslations(product.metadata) ? (
          <p role="status">
            {ar
              ? "أضف واحفظ العنوانين بالإنجليزية والعربية قبل النشر."
              : "Add and save English and Arabic titles before publishing."}
          </p>
        ) : (
          <form action={productStatus}>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="product" value={product.id} />
            <input
              type="hidden"
              name="status"
              value={product.status === "published" ? "draft" : "published"}
            />
            <label className="m-check">
              <input type="checkbox" name="confirm" value="yes" required />
              {ar
                ? "أؤكّد تغيير حالة النشر"
                : "I confirm this publication change"}
            </label>
            <MerchantSubmit>
              {product.status === "published"
                ? ar
                  ? "إلغاء النشر"
                  : "Unpublish"
                : ar
                  ? "نشر المنتج"
                  : "Publish product"}
            </MerchantSubmit>
          </form>
        )}
      </section>
      <section className="m-panel m-danger">
        <h2>{ar ? "إزالة المنتج" : "Remove product"}</h2>
        <p>
          {ar
            ? "تزيل هذه العملية المنتج من الكتالوج باستخدام حذف Medusa. لا توجد استعادة في هذه الواجهة. اكتب رابط المنتج للتأكيد:"
            : "This removes the product from the catalog using Medusa deletion. There is no restore control here. Type its handle to confirm:"}{" "}
          <bdi dir="ltr">{product.handle}</bdi>
        </p>
        <form action={deleteProduct}>
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="product" value={product.id} />
          <label>
            {ar ? "تأكيد رابط المنتج" : "Confirm product handle"}
            <input
              name="confirm_handle"
              required
              dir="ltr"
              autoComplete="off"
              maxLength={150}
            />
          </label>
          <MerchantSubmit className="m-button m-danger-button">
            {ar ? "إزالة المنتج نهائيًا من الكتالوج" : "Remove from catalog"}
          </MerchantSubmit>
        </form>
      </section>
    </div>
  );
}
