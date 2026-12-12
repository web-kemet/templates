import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules, MedusaError } from "@medusajs/framework/utils";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { brandRecord } from "../../../lib/brand-settings";
import {
  mediaLibrary,
  publicMediaUrl,
  type MediaAsset,
} from "../../../lib/media-library";
const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message);
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await mediaLibrary(req.scope));
}
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body))
    throw invalid("Invalid request");
  const body = req.body as Record<string, unknown>;
  const alt = (key: string) => {
    const text = body[key];
    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 300 ||
      /[\u0000-\u001f\u007f]/.test(text)
    )
      throw invalid("Alternative text required in both languages");
    return text.trim();
  };
  const alt_en = alt("alt_en"),
    alt_ar = alt("alt_ar");
  if (!["upload", "update"].includes(String(body.operation)))
    throw invalid("Invalid operation");
  let prepared: Buffer | undefined;
  let width = 0,
    height = 0;
  if (body.operation === "upload") {
    if (
      typeof body.content !== "string" ||
      body.content.length > 7 * 1024 * 1024 ||
      !body.content.length
    )
      throw invalid("Invalid image size");
    const buffer = Buffer.from(body.content, "base64");
    if (
      buffer.toString("base64") !== body.content ||
      buffer.length > 5 * 1024 * 1024
    )
      throw invalid("Invalid image data");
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
        throw invalid("Only static JPEG, PNG and WebP images are supported");
      const result = await decoder
        .rotate()
        .webp({ quality: 88 })
        .toBuffer({ resolveWithObject: true });
      prepared = result.data;
      width = result.info.width;
      height = result.info.height;
    } catch {
      throw invalid("Unsupported, oversized or corrupt image");
    }
  }
  await req.scope
    .resolve(Modules.LOCKING)
    .execute("platform-store-settings", async () => {
      const current = await mediaLibrary(req.scope);
      if (current.revision !== body._revision)
        throw new MedusaError(
          MedusaError.Types.CONFLICT,
          "Media changed. Reload first.",
        );
      let assets = [...current.assets];
      let createdId: string | undefined;
      try {
        if (prepared) {
          if (assets.length >= 100) throw invalid("Library limit reached");
          const [file] = await req.scope.resolve(Modules.FILE).createFiles([
            {
              filename: `library-${randomUUID()}.webp`,
              mimeType: "image/webp",
              content: prepared.toString("base64"),
              access: "public",
            },
          ]);
          createdId = file.id;
          const asset: MediaAsset = {
            id: file.id,
            url: publicMediaUrl(file.url),
            alt_en,
            alt_ar,
            width,
            height,
            bytes: prepared.length,
            created_at: new Date().toISOString(),
          };
          assets.unshift(asset);
        } else {
          if (
            typeof body.id !== "string" ||
            !assets.some((a) => a.id === body.id)
          )
            throw invalid("Unknown media");
          assets = assets.map((a) =>
            a.id === body.id ? { ...a, alt_en, alt_ar } : a,
          );
        }
        const { service, store } = await brandRecord(req.scope);
        await service.updateStores(store.id, {
          metadata: { ...store.metadata, platform_media: assets },
        });
      } catch (error) {
        if (createdId)
          await req.scope
            .resolve(Modules.FILE)
            .deleteFiles([createdId])
            .catch(() => {});
        throw error;
      }
    });
  res.json(await mediaLibrary(req.scope));
}
