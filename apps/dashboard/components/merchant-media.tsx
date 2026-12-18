import { message } from "@bubbles/locale/merchant-messages";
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
  locale: "ar" | "en" | "tr";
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
      <h2>{message(locale, "m0267")}</h2>
      <p className="m-help">{message(locale, "m0268")}</p>
      <div className="m-media-grid">
        {product.images.map((image, index) => (
          <article key={image.id}>
            <img
              src={src(image.url)}
              alt={message(locale, "dynamic1", { v0: index + 1 })}
            />
            <p>
              {index + 1}{" "}
              {product.thumbnail === image.url && message(locale, "m0269")}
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
                  {message(locale, "m0270")}
                </button>
                <button
                  className="m-button m-secondary"
                  name="operation"
                  value="down"
                  disabled={index === product.images.length - 1}
                >
                  {message(locale, "m0271")}
                </button>
                <button
                  className="m-button"
                  name="operation"
                  value="thumbnail"
                  disabled={product.thumbnail === image.url}
                >
                  {message(locale, "m0272")}
                </button>
              </div>
            </form>
            <form action={changeMedia}>
              {fields}
              <input type="hidden" name="image" value={image.id} />
              <input type="hidden" name="operation" value="remove" />
              <label className="m-check">
                <input name="confirm" value="yes" type="checkbox" required />
                {message(locale, "m0273")}
              </label>
              <MerchantSubmit className="m-button m-danger-button">
                {message(locale, "m0274")}
              </MerchantSubmit>
            </form>
          </article>
        ))}
      </div>
      {!product.images.length && <p>{message(locale, "m0275")}</p>}
      <form action={changeMedia} className="m-action-form">
        {fields}
        <input type="hidden" name="operation" value="upload" />
        <label>
          {message(locale, "m0029")}
          <input
            name="file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
          />
        </label>
        <MerchantSubmit>{message(locale, "m0276")}</MerchantSubmit>
      </form>
    </section>
  );
}
