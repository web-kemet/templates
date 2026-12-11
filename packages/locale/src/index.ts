export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export function isLocale(value: unknown): value is Locale {
  return value === "ar" || value === "en";
}
export function direction(locale: Locale) {
  return locale === "ar" ? "rtl" : "ltr";
}
export function resolveLocale(
  cookie: string | undefined,
  acceptLanguage: string | null,
): Locale {
  if (isLocale(cookie)) return cookie;
  const ranked = (acceptLanguage ?? "")
    .split(",")
    .map((entry, index) => {
      const [language, ...params] = entry.trim().toLowerCase().split(";");
      const quality = params
        .find((p) => p.trim().startsWith("q="))
        ?.trim()
        .slice(2);
      return {
        language: language.split("-")[0],
        q: quality === undefined ? 1 : Number(quality),
        index,
      };
    })
    .filter((entry) => Number.isFinite(entry.q) && entry.q > 0 && entry.q <= 1)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return (
    (ranked.find((entry) => isLocale(entry.language))?.language as
      | Locale
      | undefined) ?? defaultLocale
  );
}
