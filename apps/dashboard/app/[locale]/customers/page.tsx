export const dynamic = "force-dynamic";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import type { CustomerDirectoryData } from "../../../lib/customer-types";
import { MerchantCustomerDirectory } from "../../../components/merchant-customers";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const raw = await searchParams;
  let data: CustomerDirectoryData | undefined;
  try {
    if (
      Object.entries(raw).some(
        ([k, v]) =>
          !["q", "account", "offset"].includes(k) ||
          typeof v !== "string" ||
          v.length > 80,
      )
    )
      throw Error();
    const q = new URLSearchParams(raw as Record<string, string>);
    data = await admin(`/merchant-customers?${q}`);
  } catch {}
  return (
    <MerchantCustomerDirectory
      locale={locale}
      data={data}
      query={{
        q: typeof raw.q === "string" ? raw.q : undefined,
        account: typeof raw.account === "string" ? raw.account : undefined,
      }}
    />
  );
}
