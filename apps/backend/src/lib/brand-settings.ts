import { createHash } from "node:crypto";
import { Modules, MedusaError } from "@medusajs/framework/utils";
import type { MedusaContainer } from "@medusajs/framework/types";
export const brandDefaults = {
  schema_version: 1,
  name_en: "bubbles",
  name_ar: "bubbles",
  description_en: "A collection for your everyday routine.",
  description_ar: "مجموعة لروتينك اليومي.",
  logo: "/bubbles/wordmark-ink.webp",
  logo_light: "/bubbles/wordmark.webp",
  favicon: "/bubbles/icon.png",
  email: "",
  phone: "",
  address_en: "",
  address_ar: "",
  instagram: "",
  default_locale: "en",
  locales: "en,ar",
  foam: "#FCFDFD",
  aqua: "#E6F7F5",
  mint: "#0F7D73",
  periwinkle: "#664FB2",
  apricot: "#F3A638",
  ink: "#123C42",
};
export type BrandSettings = typeof brandDefaults;
const colors = new Set([
  "foam",
  "aqua",
  "mint",
  "periwinkle",
  "apricot",
  "ink",
]);
const urls = new Set(["logo", "logo_light", "favicon", "instagram"]);
export function validateBrand(input: unknown): BrandSettings {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid settings");
  const source = input as Record<string, unknown>;
  const value = { ...brandDefaults };
  for (const key of Object.keys(brandDefaults) as (keyof BrandSettings)[]) {
    if (key === "schema_version") continue;
    const raw = source[key];
    if (
      typeof raw !== "string" ||
      raw.length > (key.startsWith("description") ? 1000 : 300) ||
      /[\u0000-\u001f\u007f]/.test(raw)
    )
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Invalid field: ${key}`,
      );
    const text = raw.trim();
    if (colors.has(key) && !/^#[0-9a-f]{6}$/i.test(text))
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Invalid field: ${key}`,
      );
    if (urls.has(key) && text) {
      const local =
        /^\/(?!\/)[a-zA-Z0-9_./-]+$/.test(text) && !text.includes("..");
      let https = false;
      try {
        const u = new URL(text);
        https = u.protocol === "https:" && !u.username && !u.password;
      } catch {}
      if (!local && !https)
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Invalid field: ${key}`,
        );
    }
    if (
      (key === "name_en" ||
        key === "name_ar" ||
        key === "logo" ||
        key === "favicon") &&
      !text
    )
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Required field: ${key}`,
      );
    if (key === "email" && text && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text))
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid email");
    if (key === "default_locale" && !["en", "ar"].includes(text))
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid locale");
    if (key === "locales" && !["en", "ar", "en,ar"].includes(text))
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid locales");
    if (key === "instagram" && text && !text.startsWith("https://"))
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Social URL must use HTTPS",
      );
    if (key === "phone" && text && !/^[+0-9 ()-]{5,40}$/.test(text))
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid phone");
    value[key] = text;
  }
  if (!value.locales.split(",").includes(value.default_locale))
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Default locale must be enabled",
    );
  return value;
}
export async function brandRecord(scope: MedusaContainer) {
  const service = scope.resolve(Modules.STORE);
  const stores = await service.listStores({});
  if (stores.length !== 1) throw new Error("Exactly one store is required");
  return { service, store: stores[0] };
}
export async function readBrand(scope: MedusaContainer) {
  const { store } = await brandRecord(scope);
  // Explicit allowlist: never publish arbitrary store metadata or secrets.
  const stored = (store.metadata?.platform_brand ||
    {}) as Partial<BrandSettings>;
  if (stored.schema_version && stored.schema_version !== 1)
    throw new Error("Unsupported branding schema");
  return validateBrand({ ...brandDefaults, ...stored });
}

export function brandRevision(settings: unknown) {
  return createHash("sha256").update(JSON.stringify(settings)).digest("hex");
}
