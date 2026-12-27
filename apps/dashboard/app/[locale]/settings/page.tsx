import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
import { MerchantBrand } from "../../../components/merchant-brand";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const { settings, revision } = await admin<{
    settings: Record<string, string>;
    revision: string;
  }>("/brand-settings");
  return (
    <MerchantShell locale={locale} active="settings">
      <h1>{message(locale, "m0394")}</h1>
      <p>
        <a href={`/${locale}/security`}>{message(locale, "m0832")}</a>
      </p>
      <p>
        <a href={`/${locale}/settings/email`}>
          {locale === "ar"
            ? "بريد العملاء"
            : locale === "tr"
              ? "Müşteri e-postası"
              : "Customer email"}
        </a>
      </p>
      <p>
        <a href={`/${locale}/settings/invoicing`}>
          {locale === "ar"
            ? "الفوترة الإلكترونية السعودية"
            : locale === "tr"
              ? "Suudi Arabistan e-fatura kurulumu"
              : "Saudi e-invoicing setup"}
        </a>
      </p>
      <MerchantBrand
        initial={{ ...settings, _revision: revision }}
        locale={locale}
      />
    </MerchantShell>
  );
}
