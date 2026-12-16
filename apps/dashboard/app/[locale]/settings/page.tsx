import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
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
      <h1>{locale === "ar" ? "هوية المتجر" : "Store branding"}</h1>
      <p>
        <a href={`/${locale}/security`}>
          {locale === "ar"
            ? "أمان الحساب وتأكيد البريد"
            : "Account security & email verification"}
        </a>
      </p>
      <MerchantBrand
        initial={{ ...settings, _revision: revision }}
        locale={locale}
      />
    </MerchantShell>
  );
}
