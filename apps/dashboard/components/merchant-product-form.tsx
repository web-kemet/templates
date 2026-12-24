import { MerchantProductEditor } from "./merchant-product-editor";
import { message } from "@bubbles/locale/merchant-messages";
import {
  needsStorefrontTranslations,
} from "../lib/merchant-validation";
import { defaultCurrency } from "../lib/medusa-admin";
import type { AdminProduct } from "../lib/medusa-admin";
import { productStatus, deleteProduct } from "../lib/merchant-actions";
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
  const initial = Object.fromEntries(
    [
      "title_ar",
      "title_en",
      "title_tr",
      "description_ar",
      "description_en",
      "description_tr",
    ].map((key) => [
      key,
      typeof product?.metadata?.[key] === "string"
        ? String(product.metadata[key])
        : "",
    ]),
  );
  initial.handle = product?.handle || "";
  return (
    <MerchantProductEditor
      locale={locale}
      product={product?.id}
      currency={currency}
      initial={initial}
      nativeTitle={product?.title}
      nativeDescription={product?.description || undefined}
    />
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
