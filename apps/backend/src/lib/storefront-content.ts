import { MedusaError } from "@medusajs/framework/utils";
import { brandRecord, brandRevision } from "./brand-settings";
import type { MedusaContainer } from "@medusajs/framework/types";
export const contentDefaults: Record<string, string> = {
  home_title_en: "Simple moments.\nA better everyday.",
  home_title_ar: "لحظات بسيطة.\nروتين أجمل.",
  hero_description_en:
    "The bubbles collection for your daily routine. Explore the soap catalog and find your everyday bar.",
  hero_description_ar:
    "مجموعة bubbles لروتينك اليومي. استكشف كتالوج الصابون وابدأ باختيار ما يناسبك.",
  primary_cta_en: "Shop now",
  primary_cta_ar: "تسوّق الآن",
  secondary_cta_en: "Explore",
  secondary_cta_ar: "استكشف",
  navigation: "home,shop,about,blog,contact",
  privacy_en: "",
  privacy_ar: "",
  terms_en: "",
  terms_ar: "",
  shipping_en: "",
  shipping_ar: "",
  returns_en: "",
  returns_ar: "",
  seo_description_en: "",
  seo_description_ar: "",
};
const scenes = [
  ["Honey + musk", "عسل + مسك", "honey", "honey-pot-on-yellow-background"],
  ["Aloe vera", "ألوفيرا", "aloe-vera", "aloever-on-white-background"],
  ["Lavender", "لافندر", "lavender", "lavander-field"],
  ["Strawberry", "فراولة", "strawberry", "piled-strawberry"],
  ["Coffee", "قهوة", "coffee", "coffee-beans-full"],
  [
    "Charcoal + musk",
    "فحم + مسك",
    "musk-charcoal",
    "diagonal-coal-piled-on-white-background",
  ],
];
contentDefaults.slide_count = "6";
scenes.forEach(([en, ar, file, scene], i) => {
  const prefix = `slide_${i + 1}_`;
  Object.assign(contentDefaults, {
    [prefix + "name_en"]: en,
    [prefix + "name_ar"]: ar,
    [prefix + "image"]: `/bubbles/${file}.webp`,
    [prefix + "hero_image"]: `/bubbles/${i === 0 ? "hero-honey" : file}.webp`,
    [prefix + "background"]: `/bubbles/scenes/${scene}.webp`,
    [prefix + "alt_en"]: `bubbles ${en}`,
    [prefix + "alt_ar"]: `صابون bubbles ${ar}`,
  });
});
export function validateContent(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid content");
  const source = input as Record<string, unknown>;
  const value: Record<string, string> = {};
  for (const key of Object.keys(contentDefaults)) {
    const raw = source[key];
    const long = /^(privacy|terms|shipping|returns)_/.test(key);
    if (
      typeof raw !== "string" ||
      raw.length >
        (long ? 20000 : key.startsWith("hero_description") ? 1000 : 300) ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw)
    )
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Invalid field: ${key}`,
      );
    const text = raw.trim();
    if (/^slide_\d+_(image|hero_image|background)$/.test(key)) {
      let safe =
        /^\/(?!\/)[a-zA-Z0-9_./-]+$/.test(text) && !text.includes("..");
      try {
        const url = new URL(text);
        safe = url.protocol === "https:" && !url.username && !url.password;
      } catch {}
      if (!safe)
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Invalid image: ${key}`,
        );
    }
    if (/^slide_\d+_(name|alt)_/.test(key) && !text)
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `Required: ${key}`);
    if (key === "slide_count" && !/^[1-6]$/.test(text))
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "One to six slides required",
      );
    value[key] = text;
  }
  if (
    !value.home_title_en ||
    !value.home_title_ar ||
    !value.primary_cta_en ||
    !value.primary_cta_ar
  )
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Missing heading or action label",
    );
  const nav = value.navigation.split(",");
  if (
    !nav.length ||
    new Set(nav).size !== nav.length ||
    nav.some(
      (n) => !["home", "shop", "about", "blog", "contact"].includes(n),
    ) ||
    !nav.includes("shop")
  )
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Invalid navigation; shop is required",
    );
  return value;
}
export async function contentRecord(scope: MedusaContainer) {
  const { store } = await brandRecord(scope);
  const record = store.metadata?.platform_content as
    | {
        schema_version?: number;
        draft?: Record<string, string>;
        published?: Record<string, string>;
      }
    | undefined;
  if (record?.schema_version && record.schema_version !== 1)
    throw new Error("Unsupported content schema");
  const draft = validateContent({ ...contentDefaults, ...record?.draft });
  const published = validateContent({
    ...contentDefaults,
    ...record?.published,
  });
  return { draft, published, revision: brandRevision({ draft, published }) };
}
