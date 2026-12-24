// Read-only display fallback. Never writes a translation back to source metadata.
export function productDisplayTitle(
  product: { title: string; metadata?: Record<string, unknown> | null },
  locale: "en" | "ar" | "tr",
) {
  const translated = product.metadata?.[`title_${locale}`];
  return typeof translated === "string" && translated.trim()
    ? translated
    : product.title;
}
