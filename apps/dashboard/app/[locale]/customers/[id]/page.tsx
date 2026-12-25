export const dynamic = "force-dynamic";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import type { CustomerDetailData } from "../../../../lib/customer-types";
import { MerchantCustomerDetail } from "../../../../components/merchant-customers";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !/^cus_[A-Za-z0-9]{1,100}$/.test(id)) notFound();
  await requireMerchant(locale);
  const raw = await searchParams;
  let data: CustomerDetailData | undefined;
  try {
    if (
      Object.entries(raw).some(
        ([k, v]) =>
          !["address_offset", "order_offset"].includes(k) ||
          typeof v !== "string" ||
          v.length > 5,
      )
    )
      throw Error();
    data = await admin(
      `/merchant-customers/${id}?${new URLSearchParams(raw as Record<string, string>)}`,
    );
  } catch {}
  return (
    <MerchantCustomerDetail
      locale={locale}
      data={data}
      retryHref={`/${locale}/customers/${id}`}
    />
  );
}
