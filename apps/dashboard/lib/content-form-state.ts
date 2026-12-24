// Mirrors the native content schema; parity is checked against the built validator.
export const contentFields = [
  "home_title_en",
  "home_title_ar",
  "hero_description_en",
  "hero_description_ar",
  "primary_cta_en",
  "primary_cta_ar",
  "secondary_cta_en",
  "secondary_cta_ar",
  "navigation",
  "privacy_en",
  "privacy_ar",
  "terms_en",
  "terms_ar",
  "shipping_en",
  "shipping_ar",
  "returns_en",
  "returns_ar",
  "seo_description_en",
  "seo_description_ar",
  "home_sections",
  "featured_handles",
  "footer_links_1",
  "footer_links_2",
  "footer_links_3",
  "footer_note_en",
  "footer_note_ar",
  "products_title_en",
  "products_title_ar",
  "products_body_en",
  "products_body_ar",
  "why_title_en",
  "why_title_ar",
  "why_body_en",
  "why_body_ar",
  "why_image",
  "why_alt_en",
  "why_alt_ar",
  "help_title_en",
  "help_title_ar",
  "help_body_en",
  "help_body_ar",
  "help_image",
  "help_alt_en",
  "help_alt_ar",
  "help_image_2",
  "help_image_3",
  "help_points_en",
  "help_points_ar",
  "about_title_en",
  "about_title_ar",
  "about_body_en",
  "about_body_ar",
  "feature_1_title_en",
  "feature_1_title_ar",
  "feature_1_body_en",
  "feature_1_body_ar",
  "feature_2_title_en",
  "feature_2_title_ar",
  "feature_2_body_en",
  "feature_2_body_ar",
  "feature_3_title_en",
  "feature_3_title_ar",
  "feature_3_body_en",
  "feature_3_body_ar",
  "feature_4_title_en",
  "feature_4_title_ar",
  "feature_4_body_en",
  "feature_4_body_ar",
  "slide_count",
  "slide_1_name_en",
  "slide_1_product",
  "slide_1_name_ar",
  "slide_1_image",
  "slide_1_hero_image",
  "slide_1_background",
  "slide_1_alt_en",
  "slide_1_alt_ar",
  "slide_2_name_en",
  "slide_2_product",
  "slide_2_name_ar",
  "slide_2_image",
  "slide_2_hero_image",
  "slide_2_background",
  "slide_2_alt_en",
  "slide_2_alt_ar",
  "slide_3_name_en",
  "slide_3_product",
  "slide_3_name_ar",
  "slide_3_image",
  "slide_3_hero_image",
  "slide_3_background",
  "slide_3_alt_en",
  "slide_3_alt_ar",
  "slide_4_name_en",
  "slide_4_product",
  "slide_4_name_ar",
  "slide_4_image",
  "slide_4_hero_image",
  "slide_4_background",
  "slide_4_alt_en",
  "slide_4_alt_ar",
  "slide_5_name_en",
  "slide_5_product",
  "slide_5_name_ar",
  "slide_5_image",
  "slide_5_hero_image",
  "slide_5_background",
  "slide_5_alt_en",
  "slide_5_alt_ar",
  "slide_6_name_en",
  "slide_6_product",
  "slide_6_name_ar",
  "slide_6_image",
  "slide_6_hero_image",
  "slide_6_background",
  "slide_6_alt_en",
  "slide_6_alt_ar",
] as const;
export function contentFormValues(form: FormData) {
  const values: Record<string, string> = {};
  let invalid = false;
  for (const key of [...contentFields, "_revision", "_operation"]) {
    const max = /^(privacy|terms|shipping|returns)_/.test(key)
      ? 20000
      : key.startsWith("hero_description") ||
          key.includes("_body_") ||
          key.startsWith("help_points")
        ? 1000
        : 300;
    const raw = form.get(key);
    if (raw === null) continue;
    values[key] = typeof raw === "string" ? raw.slice(0, max) : "";
    if (
      form.getAll(key).length > 1 ||
      typeof raw !== "string" ||
      raw.length > max ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw)
    )
      invalid = true;
  }
  if (!values._revision || !["save", "publish"].includes(values._operation))
    invalid = true;
  return { values, invalid };
}
