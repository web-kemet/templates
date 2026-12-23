import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import Link from "next/link";
import { isLocale } from "@bubbles/locale/merchant";
import { requireMerchant } from "../../../lib/medusa-admin";
import { PaymentGatewayGuide } from "../../../components/payment-gateway-guide";
import { MerchantShell } from "../../../components/merchant-shell";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ gateway?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const query = await searchParams;
  const selected =
    typeof query.gateway === "string" ? query.gateway : undefined;
  return (
    <MerchantShell locale={locale} active="payments">
      <div className="m-page-heading">
        <div>
          <h1>{message(locale, "m0388")}</h1>
          <Link href={`/${locale}/payments/connection`}>
            {message(locale, "m0731")}
          </Link>
          <Link href={`/${locale}/payments/completions`}>
            {message(locale, "m0732")}
          </Link>
          <Link href={`/${locale}/payments/activity`}>
            {message(locale, "m0733")}
          </Link>
          <p>{message(locale, "m0734")}</p>
        </div>
      </div>
      <PaymentGatewayGuide locale={locale} selected={selected} />

      <section className="m-panel">
        <h2>{message(locale, "m0762")}</h2>
        <p>{message(locale, "m0763")}</p>
        <ol>
          <li>{message(locale, "m0764")}</li>
          <li>
            <a
              href="https://account.nowpayments.io/create-account?link_id=4209355099"
              target="_blank"
              rel="noopener noreferrer sponsored"
              referrerPolicy="no-referrer"
            >
              {message(locale, "m0765")}
            </a>
            {" — "}
            {message(locale, "m0766")}
          </li>
          <li>{message(locale, "m0767")}</li>
          <li>{message(locale, "m0768")}</li>
        </ol>
        <p>{message(locale, "m0769")}</p>
      </section>
      <section className="m-panel">
        <h2>{message(locale, "m0770")}</h2>
        <p>{message(locale, "m0771")}</p>
        <Link href={`/${locale}/commerce`}>{message(locale, "m0772")}</Link>
        <p>{message(locale, "m0773")}</p>
      </section>
    </MerchantShell>
  );
}
