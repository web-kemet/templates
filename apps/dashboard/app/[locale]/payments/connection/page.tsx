import { message } from "@bubbles/locale/merchant-messages";
import { NowpaymentsActivation } from "../../../../components/nowpayments-activation";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../components/merchant-shell";
import { MerchantPaymentConnection } from "../../../../components/merchant-payment-connection";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  let draft:
    | {
        revision: number;
        api_key_check?: string;
        provider_probe_available?: boolean;
        credential_present: boolean;
        state: string;
        draft_only: boolean;
        activation_allowed: boolean;
      }
    | undefined;
  try {
    const result = await admin<NonNullable<typeof draft>>(
      "/payment-connection",
    );
    if (
      Number.isSafeInteger(result.revision) &&
      result.revision >= 0 &&
      result.draft_only === true &&
      result.activation_allowed === false
    )
      draft = result;
  } catch {
    /* Configuration/authorization/storage unavailable, not an empty connection. */
  }
  let activation: { revision: number; state: string } | undefined;
  try {
    activation = await admin("/nowpayments-activation");
  } catch {}
  const ar = locale === "ar";
  return (
    <MerchantShell locale={locale} active="payments">
      <h1>{message(locale, "m0723")}</h1>
      <p>
        {activation
          ? message(locale, "stagingControls")
          : message(locale, "paymentsNotActive")}
      </p>
      {activation && (
        <NowpaymentsActivation
          key={activation.revision}
          locale={locale}
          revision={activation.revision}
          connectionState={activation.state}
        />
      )}
      {!draft ? (
        <p role="status">{message(locale, "m0724")}</p>
      ) : (
        <>
          <p>
            {draft.credential_present
              ? message(locale, "m0725")
              : message(locale, "m0726")}
          </p>
          <p>
            {draft.api_key_check === "merchant_read_confirmed"
              ? message(locale, "m0727")
              : message(locale, "m0728")}
          </p>
          {["configured", "disabled"].includes(draft.state) ? (
            <MerchantPaymentConnection
              locale={locale}
              revision={draft.revision}
              connectionState={draft.state}
              probeAvailable={draft.provider_probe_available === true}
            />
          ) : (
            <p role="status">{message(locale, "m0729")}</p>
          )}
        </>
      )}
      <p>
        <a href={`/${locale}/payments`}>{message(locale, "m0730")}</a>
      </p>
    </MerchantShell>
  );
}
