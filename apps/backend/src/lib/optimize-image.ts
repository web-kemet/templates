import sharp from "sharp";
import { MedusaError } from "@medusajs/framework/utils";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export async function optimizeImage(content: unknown) {
  const invalid = () =>
    new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Use a static JPEG, PNG or WebP up to 5 MB and 20 megapixels",
    );
  if (
    typeof content !== "string" ||
    !content.length ||
    content.length > 7 * 1024 * 1024
  )
    throw invalid();
  const buffer = Buffer.from(content, "base64");
  if (buffer.length > MAX_IMAGE_BYTES || buffer.toString("base64") !== content)
    throw invalid();
  try {
    const decoder = sharp(buffer, {
      limitInputPixels: 20000000,
      failOn: "warning",
    });
    const info = await decoder.metadata();
    if (
      !["jpeg", "png", "webp"].includes(info.format || "") ||
      !info.width ||
      !info.height ||
      (info.pages || 1) > 1
    )
      throw invalid();
    return await decoder
      .rotate()
      .resize({
        width: 2000,
        height: 2000,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw invalid();
  }
}
