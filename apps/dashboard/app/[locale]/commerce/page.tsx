import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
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
          <h1>{message(locale, "m0575")}</h1>
          <p>{message(locale, "m0576")}</p>
        </div>
      </div>
      {data ? (
        <MerchantCommerce
          data={data}
          locale={locale}
          notice={(await searchParams).notice}
        />
      ) : (
        <p role="alert">{message(locale, "m0577")}</p>
      )}
    </MerchantShell>
  );
}
