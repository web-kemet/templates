import { createHash } from "node:crypto";
import type { AdminProduct } from "../lib/medusa-admin";
import { changeMedia } from "../lib/media-actions";
import { MerchantSubmit } from "./merchant-submit";
function src(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.pathname.startsWith("/static/"))
      return `/media/${encodeURIComponent(parsed.pathname.split("/").pop()!)}`;
    if (parsed.protocol === "https:") return url;
  } catch {}
  return "";
}
export function MerchantMedia({
  product,
  locale,
}: {
  product: AdminProduct;
  locale: "ar" | "en";
}) {
  const ar = locale === "ar";
  const snapshot = createHash("sha256")
    .update(JSON.stringify([product.thumbnail, product.images]))
    .digest("hex");
  const fields = (
    <>
      <input type="hidden" name="product" value={product.id} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="snapshot" value={snapshot} />
    </>
  );
  return (
    <section className="m-panel" id="media">
      <h2>{ar ? "صور المنتج" : "Product images"}</h2>
      <p className="m-help">
        {ar
          ? "حتى 12 صورة. JPEG أو PNG أو WebP، بحد أقصى 5 ميجابايت للصورة. التغييرات تظهر مباشرة في المتجر. الإزالة تفصل الصورة عن المنتج ولا تحذف الملف من التخزين."
          : "Up to 12 images. JPEG, PNG or WebP, maximum 5 MB each. Changes affect the live store. Removal detaches the image; it does not delete the stored file."}
      </p>
      <div className="m-media-grid">
        {product.images.map((image, index) => (
          <article key={image.id}>
            <img
              src={src(image.url)}
              alt={
                ar ? `صورة المنتج ${index + 1}` : `Product image ${index + 1}`
              }
            />
            <p>
              {index + 1}{" "}
              {product.thumbnail === image.url &&
                (ar ? "· الصورة الرئيسية" : "· Thumbnail")}
            </p>
            <form action={changeMedia}>
              {fields}
              <input type="hidden" name="image" value={image.id} />
              <div className="m-media-buttons">
                <button
                  className="m-button m-secondary"
                  name="operation"
                  value="up"
                  disabled={index === 0}
                >
                  {ar ? "للأعلى" : "Move up"}
                </button>
                <button
                  className="m-button m-secondary"
                  name="operation"
                  value="down"
                  disabled={index === product.images.length - 1}
                >
                  {ar ? "للأسفل" : "Move down"}
                </button>
                <button
                  className="m-button"
                  name="operation"
                  value="thumbnail"
                  disabled={product.thumbnail === image.url}
                >
                  {ar ? "تعيين الرئيسية" : "Set thumbnail"}
                </button>
              </div>
            </form>
            <form action={changeMedia}>
              {fields}
              <input type="hidden" name="image" value={image.id} />
              <input type="hidden" name="operation" value="remove" />
              <label className="m-check">
                <input name="confirm" value="yes" type="checkbox" required />
                {ar ? "تأكيد فصل الصورة" : "Confirm detach image"}
              </label>
              <MerchantSubmit className="m-button m-danger-button">
                {ar ? "إزالة الصورة" : "Remove image"}
              </MerchantSubmit>
            </form>
          </article>
        ))}
      </div>
      {!product.images.length && (
        <p>{ar ? "لا توجد صور بعد." : "No images yet."}</p>
      )}
      <form action={changeMedia} className="m-action-form">
        {fields}
        <input type="hidden" name="operation" value="upload" />
        <label>
          {ar ? "رفع صورة" : "Upload image"}
          <input
            name="file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
          />
        </label>
        <MerchantSubmit>{ar ? "رفع وإضافة" : "Upload & attach"}</MerchantSubmit>
      </form>
    </section>
  );
}
