"use client";
import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { locales, type Locale, isLocale } from "@bubbles/locale/merchant";
const names: Record<Locale, string> = {
  en: "English",
  ar: "العربية",
  tr: "Türkçe",
};
function Links({ locale }: { locale: Locale }) {
  const path = usePathname(),
    params = useSearchParams();
  return (
    <nav
      className="m-language-switcher"
      aria-label={
        {
          en: "Dashboard language",
          ar: "لغة لوحة الإدارة",
          tr: "Yönetim paneli dili",
        }[locale]
      }
    >
      {locales.map((target) => {
        const parts = path.split("/");
        if (isLocale(parts[1])) parts[1] = target;
        const query = new URLSearchParams(params.toString());
        for (const key of [
          "token",
          "code",
          "reset_token",
          "verification_token",
        ])
          query.delete(key);
        query.set("lang", target);
        return (
          <a
            key={target}
            href={`${parts.join("/")}?${query}`}
            lang={target}
            hrefLang={target}
            aria-current={target === locale ? "true" : undefined}
          >
            {names[target]}
          </a>
        );
      })}
    </nav>
  );
}
export function MerchantLanguageSwitcher({ locale }: { locale: Locale }) {
  return (
    <Suspense
      fallback={
        <nav aria-label="English / العربية / Türkçe">{names[locale]}</nav>
      }
    >
      <Links locale={locale} />
    </Suspense>
  );
}
