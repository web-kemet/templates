import { MerchantProductEditor } from "./merchant-product-editor";
import { message } from "@bubbles/locale/merchant-messages";
import { needsStorefrontTranslations } from "../lib/merchant-validation";
import { admin, defaultCurrency } from "../lib/medusa-admin";
import type { AdminProduct } from "../lib/medusa-admin";
import { productStatus, deleteProduct } from "../lib/merchant-actions";
import { MerchantSubmit } from "./merchant-submit";
export async function ProductForm({
  locale,
  product,
  proposalId,
}: {
  locale: "ar" | "en" | "tr";
  product?: AdminProduct;
  proposalId?: string;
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
  let proposalApplied = false;
  if (product && proposalId && /^aprop_[a-f0-9]{32}$/.test(proposalId)) {
    try {
      const data = await admin<{
        proposals: Array<{
          id: string;
          product_id: string;
          expected_updated_at: string;
          changes: Record<string, string>;
        }>;
      }>("/agent-connections");
      const p = data.proposals.find(
        (p) => p.id === proposalId && p.product_id === product.id,
      );
      if (
        p &&
        new Date(p.expected_updated_at).getTime() ===
          new Date(product.updated_at || "").getTime()
      ) {
        for (const key of [
          "title_en",
          "title_ar",
          "description_en",
          "description_ar",
        ])
          if (typeof p.changes[key] === "string") initial[key] = p.changes[key];
        proposalApplied = true;
      }
    } catch {}
  }

  return (
    <>
      {proposalId && (
        <p role="status" className="m-notice">
          {proposalApplied
            ? locale === "ar"
              ? "تم تحميل اقتراح الوكيل للمراجعة فقط. لم يُحفظ شيء. راجع النص ثم احفظه إن وافقت."
              : locale === "tr"
                ? "Aracı önerisi yalnızca inceleme için yüklendi. Henüz kaydedilmedi. Metni inceleyip onaylıyorsanız kaydedin."
                : "Agent proposal loaded for review only. Nothing has been saved. Review the text and save only if you approve."
            : locale === "ar"
              ? "الاقتراح غير متاح أو تغير المنتج. تظهر النصوص الحالية المحفوظة؛ اطلب اقتراحًا جديدًا."
              : locale === "tr"
                ? "Öneri kullanılamıyor veya ürün değişti. Geçerli kayıtlı metin gösteriliyor; yeni bir öneri isteyin."
                : "The proposal is unavailable or the product changed. Current saved copy is shown; request a fresh proposal."}
        </p>
      )}
      <MerchantProductEditor
        locale={locale}
        product={product?.id}
        currency={currency}
        initial={initial}
        nativeTitle={product?.title}
        nativeDescription={product?.description || undefined}
      />
    </>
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
