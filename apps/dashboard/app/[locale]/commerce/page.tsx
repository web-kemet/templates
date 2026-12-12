import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
import {
  MerchantCommerce,
  type CommerceSettings,
} from "../../../components/merchant-commerce";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  let data: CommerceSettings | undefined;
  try {
    data = await admin<CommerceSettings>("/commerce-settings");
  } catch {}
  return (
    <MerchantShell locale={locale} active="commerce">
      <div className="m-page-heading">
        <div>
          <h1>
            {locale === "ar"
              ? "الأسواق والعملات والضرائب"
              : "Markets, currency & tax"}
          </h1>
          <p>
            {locale === "ar"
              ? "إعدادات تجارية صريحة — لا تحويل تلقائي للعملة ولا تفعيل ضرائب ضمني."
              : "Explicit commercial settings — no automatic currency conversion or implicit tax activation."}
          </p>
        </div>
      </div>
      {data ? (
        <MerchantCommerce
          data={data}
          locale={locale}
          notice={(await searchParams).notice}
        />
      ) : (
        <p role="alert">
          {locale === "ar"
            ? "تعذّر تحميل الإعدادات."
            : "Commerce settings unavailable. Reload to retry."}
        </p>
      )}
    </MerchantShell>
  );
}
