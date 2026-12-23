import { message } from "@bubbles/locale/merchant-messages";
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
  locale: "ar" | "en" | "tr";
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
          {message(locale, "m0323")}{" "}
          <a href={`/${locale}/commerce`}>{message(locale, "m0324")}</a>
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
      <h2>{message(locale, "m0325")}</h2>
      {!product && (
        <label>
          {message(locale, "createProductImage")}
          <input
            type="file"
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
              meta("title_ar") ||
              (meta("title_tr") ? "" : product?.title) ||
              "",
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
              defaultValue={f.value}
              required
              maxLength={200}
            />
          </label>
        ))}
        <label className="m-full">
          {message(locale, "m0330")}
          <input
            name="handle"
            dir="ltr"
            defaultValue={product?.handle || ""}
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
          {message(locale, "m0333")}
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
              {message(locale, "m0334")}
              <input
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
      <MerchantSubmit>
        {product ? message(locale, "m0336") : message(locale, "m0291")}
      </MerchantSubmit>
    </form>
  );
}
export function ProductLifecycle({
  product,
  locale,
}: {
  product: AdminProduct;
  locale: "ar" | "en" | "tr";
}) {
  const ar = locale === "ar";
  return (
    <div className="m-lifecycle">
      <section className="m-panel">
        <h2>{message(locale, "m0337")}</h2>
        <p>{message(locale, "m0338")}</p>
        {product.status !== "published" &&
        needsStorefrontTranslations(product.metadata) ? (
          <p role="status">{message(locale, "m0339")}</p>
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
              {message(locale, "m0340")}
            </label>
            <MerchantSubmit>
              {product.status === "published"
                ? message(locale, "m0341")
                : message(locale, "m0342")}
            </MerchantSubmit>
          </form>
        )}
      </section>
      <section className="m-panel m-danger">
        <h2>{message(locale, "m0343")}</h2>
        <p>
          {message(locale, "m0344")} <bdi dir="ltr">{product.handle}</bdi>
        </p>
        <form action={deleteProduct}>
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="product" value={product.id} />
          <label>
            {message(locale, "m0345")}
            <input
              name="confirm_handle"
              required
              dir="ltr"
              autoComplete="off"
              maxLength={150}
            />
          </label>
          <MerchantSubmit className="m-button m-danger-button">
            {message(locale, "m0346")}
          </MerchantSubmit>
        </form>
      </section>
    </div>
  );
}
