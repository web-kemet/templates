export const blogFieldLimits: Record<string, number> = {
  slug: 160,
  cover: 2000,
};
for (const lang of ["en", "ar"])
  for (const [key, max] of Object.entries({
    title: 160,
    excerpt: 500,
    author: 160,
    seo: 320,
    body: 40000,
    alt: 300,
  }))
    blogFieldLimits[`${key}_${lang}`] = max;
/** Bounded whitelist only; the native validator remains authoritative for content and publishing. */
export function blogFormValues(form: FormData) {
  const values: Record<string, string> = {},
    fields: string[] = [];
  for (const [key, max] of Object.entries(blogFieldLimits)) {
    const raw = form.get(key);
    // Multipart textarea line endings must match the native validator's LF normalisation.
    const normalized =
      typeof raw === "string" ? raw.replace(/\r\n/g, "\n") : "";
    values[key] = normalized.slice(0, max);
    if (
      form.getAll(key).length > 1 ||
      (raw !== null && typeof raw !== "string") ||
      (typeof raw === "string" &&
        (normalized.length > max ||
          /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(normalized)))
    )
      fields.push(key);
  }
  const invalid = (key: string) => {
    if (!fields.includes(key)) fields.push(key);
  };
  if (
    form.get("operation") !== "unpublish" &&
    values.slug &&
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values.slug.trim())
  )
    invalid("slug");
  if (form.get("operation") === "publish") {
    for (const key of ["slug", "title_en", "title_ar", "body_en", "body_ar"])
      if (!values[key].trim()) invalid(key);
    if (values.cover.trim())
      for (const key of ["alt_en", "alt_ar"])
        if (!values[key].trim()) invalid(key);
  }
  return { values, fields };
}
