import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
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
          <h1>{message(locale, "m0391")}</h1>
          <p>{message(locale, "m0833")}</p>
        </div>
      </div>
      {data ? (
        <MerchantShipping
          data={data}
          locale={locale}
          notice={(await searchParams).notice}
        />
      ) : (
        <p role="alert">{message(locale, "m0834")}</p>
      )}
    </MerchantShell>
  );
}
