export const locales = ["ar", "en", "tr"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export function isLocale(value: unknown): value is Locale {
  return value === "ar" || value === "en" || value === "tr";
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

/** Untrusted form/body locale: never becomes a path segment without validation. */
export function merchantLocale(value: unknown): Locale {
  return isLocale(value) ? value : defaultLocale;
}

export function localeTag(locale: Locale): string {
  return { en: "en-US", ar: "ar", tr: "tr-TR" }[locale];
}
/** Reference country/currency names only. Never translate merchant-entered names. */
export function countryName(locale: Locale, code: string): string {
  try {
    return (
      new Intl.DisplayNames(localeTag(locale), { type: "region" }).of(
        code.toUpperCase(),
      ) || code.toUpperCase()
    );
  } catch {
    return code.toUpperCase();
  }
}
export function currencyName(locale: Locale, code: string): string {
  try {
    return (
      new Intl.DisplayNames(localeTag(locale), { type: "currency" }).of(
        code.toUpperCase(),
      ) || code.toUpperCase()
    );
  } catch {
    return code.toUpperCase();
  }
}
export function merchantDate(locale: Locale, value: string): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(localeTag(locale), {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
        calendar: "gregory",
      }).format(date)
    : "—";
}
