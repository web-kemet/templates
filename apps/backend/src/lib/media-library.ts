import type { MedusaContainer } from "@medusajs/framework/types";
import { brandRecord, brandRevision } from "./brand-settings";
export type MediaAsset = {
  id: string;
  url: string;
  alt_en: string;
  alt_ar: string;
  width: number;
  height: number;
  bytes: number;
  created_at: string;
};
export async function mediaLibrary(scope: MedusaContainer) {
  const { store } = await brandRecord(scope);
  const assets = (store.metadata?.platform_media || []) as MediaAsset[];
  if (!Array.isArray(assets)) throw new Error("Invalid media library");
  return { assets, revision: brandRevision(assets) };
}
export function publicMediaUrl(url: string) {
  const parsed = new URL(url);
  if (
    process.env.MEDIA_STORAGE !== "s3" &&
    parsed.pathname.startsWith("/static/")
  )
    return "/media/" + encodeURIComponent(parsed.pathname.split("/").pop()!);
  if (parsed.protocol !== "https:")
    throw new Error("Media provider must return HTTPS public URLs");
  return url;
}
