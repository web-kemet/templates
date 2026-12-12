import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
import {
  MerchantShipping,
  type ShippingSetup,
} from "../../../components/merchant-shipping";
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
  let data: ShippingSetup | undefined;
  try {
    data = await admin<ShippingSetup>("/shipping-setup");
  } catch {}
  return (
    <MerchantShell locale={locale} active="shipping">
      <div className="m-page-heading">
        <div>
          <h1>{locale === "ar" ? "الشحن والتوصيل" : "Shipping & delivery"}</h1>
          <p>
            {locale === "ar"
              ? "ملفات الشحن ومناطق الخدمة والأسعار الثابتة."
              : "Shipping profiles, country coverage and flat rates."}
          </p>
        </div>
      </div>
      {data ? (
        <MerchantShipping
          data={data}
          locale={locale}
          notice={(await searchParams).notice}
        />
      ) : (
        <p role="alert">
          {locale === "ar"
            ? "تعذّر تحميل إعدادات الشحن. أعد المحاولة."
            : "Shipping setup unavailable. Reload to retry."}
        </p>
      )}
    </MerchantShell>
  );
}
