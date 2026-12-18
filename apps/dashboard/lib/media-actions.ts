"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  admin,
  getProduct,
  requireMerchant,
  validProductId,
} from "./medusa-admin";
import { createHash } from "node:crypto";
export async function changeMedia(form: FormData) {
  const locale = merchantLocale(form.get("locale")),
    id = String(form.get("product") || "");
  await requireMerchant(locale);
  let failed = false;
  try {
    const product = await getProduct(id);
    const snapshot = createHash("sha256")
      .update(JSON.stringify([product.thumbnail, product.images]))
      .digest("hex");
    if (form.get("snapshot") !== snapshot) throw new Error("Reload first");
    let images = product.images.map((i) => ({ url: i.url }));
    let thumbnail = product.thumbnail || null;
    const operation = String(form.get("operation"));
    const image = product.images.find((i) => i.id === form.get("image"));
    if (operation === "upload") {
      if (images.length >= 12) throw new Error("Image limit");
      const file = form.get("file");
      if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024)
        throw new Error("Invalid size");
      const buffer = Buffer.from(await file.arrayBuffer());
      const jpeg = buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255,
        png = buffer
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
        webp =
          buffer.toString("ascii", 0, 4) === "RIFF" &&
          buffer.toString("ascii", 8, 12) === "WEBP";
      const mime = jpeg
        ? "image/jpeg"
        : png
          ? "image/png"
          : webp
            ? "image/webp"
            : null;
      if (!mime || mime !== file.type) throw new Error("Invalid image");
      const payload = new FormData();
      payload.append(
        "files",
        new Blob([buffer], { type: mime }),
        `product-${Date.now()}.${jpeg ? "jpg" : png ? "png" : "webp"}`,
      );
      const response = await fetch(
        `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}/admin/uploads`,
        {
          method: "POST",
          headers: {
            authorization: `Bearer ${(await cookies()).get("bubbles-merchant")?.value}`,
          },
          body: payload,
          signal: AbortSignal.timeout(30000),
        },
      );
      if (!response.ok) throw new Error("Upload failed");
      const result = await response.json();
      const url = result.files?.[0]?.url;
      if (typeof url !== "string" || !/^https?:\/\//.test(url))
        throw new Error("Invalid file URL");
      images.push({ url });
      if (!thumbnail) thumbnail = url;
    } else {
      if (!image) throw new Error("Unknown image");
      const index = product.images.indexOf(image);
      if (operation === "thumbnail") thumbnail = image.url;
      else if (operation === "remove") {
        if (form.get("confirm") !== "yes") throw new Error("Confirm removal");
        images.splice(index, 1);
        if (thumbnail === image.url) thumbnail = images[0]?.url || null;
      } else if (operation === "up" && index > 0)
        [images[index - 1], images[index]] = [images[index], images[index - 1]];
      else if (operation === "down" && index < images.length - 1)
        [images[index + 1], images[index]] = [images[index], images[index + 1]];
      else throw new Error("Invalid operation");
    }
    await admin(`/products/${product.id}`, { images, thumbnail });
  } catch {
    failed = true;
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(
    `/${locale}/products${validProductId(id) ? `/${id}` : ""}?${failed ? "error=media" : "saved=media"}#media`,
  );
}
