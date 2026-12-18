import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import Link from "next/link";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import { PaymentGatewayGuide } from "../../../components/payment-gateway-guide";
import { MerchantShell } from "../../../components/merchant-shell";

type Setup = {
  nowpayments_configuration?: {
    activation_allowed: boolean;
    verification: string;
    configuration: { name: string; present: boolean }[];
    issues: { code: string; field?: string }[];
  };
  providers: {
    id: string;
    name: string;
    implementation:
      | "native_scaffold"
      | "development_adapter"
      | "transport_scaffold"
      | "planned";
    credentials: { name: string; present: boolean }[];
  }[];
  methods: string[];
};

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
  let data: Setup | undefined;
  try {
    data = await admin<Setup>("/payment-setup");
  } catch {}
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
      <details>
        <summary>{message(locale, "m0735")}</summary>
        <section className="m-panel">
          <h2>{message(locale, "m0736")}</h2>
          <p>{message(locale, "m0737")}</p>
        </section>
        {!data ? (
          <p role="alert">{message(locale, "m0738")}</p>
        ) : (
          <>
            {data.nowpayments_configuration && (
              <section className="m-panel">
                <h2>{message(locale, "m0739")}</h2>
                <p>{message(locale, "m0740")}</p>
                <p>{message(locale, "m0741")}</p>
                <ul>
                  {data.nowpayments_configuration.configuration.map((field) => (
                    <li key={field.name}>
                      <code>{field.name}</code> —{" "}
                      {field.present
                        ? message(locale, "m0742")
                        : message(locale, "m0743")}
                    </li>
                  ))}
                </ul>
                <h3>{message(locale, "m0744")}</h3>
                <ul>
                  {data.nowpayments_configuration.issues.map((issue, index) => (
                    <li key={index}>
                      {{
                        missing: message(locale, "m0743"),
                        invalid_boolean: message(locale, "m0745"),
                        secrets_not_independent: message(locale, "m0746"),
                        secret_too_short: message(locale, "m0747"),
                        blocked_shipping_country: message(locale, "m0748"),
                        invalid_fixed_destination: message(locale, "m0749"),
                        source_release_gate_closed: message(locale, "m0750"),
                        unsupported_fiat_precision: message(locale, "m0751"),
                        public_payment_configuration: message(locale, "m0752"),
                      }[issue.code] || message(locale, "m0753")}
                      {issue.field && (
                        <>
                          {" "}
                          — <code>{issue.field}</code>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {data.providers
              .filter((provider) =>
                ["stripe", "iyzico", "moyasar", "nowpayments"].includes(
                  provider.id,
                ),
              )
              .map((provider) => (
                <section className="m-panel" key={provider.id}>
                  <h2 dir="ltr">{provider.name}</h2>
                  <p>
                    {provider.implementation === "native_scaffold"
                      ? message(locale, "m0754")
                      : provider.implementation === "development_adapter"
                        ? message(locale, "m0755")
                        : provider.implementation === "transport_scaffold"
                          ? message(locale, "m0756")
                          : message(locale, "m0757")}
                  </p>
                  <ul>
                    {provider.credentials.map((credential) => (
                      <li key={credential.name}>
                        <code dir="ltr" style={{ overflowWrap: "anywhere" }}>
                          {credential.name}
                        </code>
                        {" — "}
                        {credential.present
                          ? message(locale, "m0758")
                          : message(locale, "m0743")}
                      </li>
                    ))}
                  </ul>
                  <p>{message(locale, "m0759")}</p>
                </section>
              ))}
            <section className="m-panel">
              <h2>{message(locale, "m0760")}</h2>
              <p dir="ltr">{data.methods.join(" · ")}</p>
              <p>{message(locale, "m0761")}</p>
            </section>
          </>
        )}
      </details>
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
