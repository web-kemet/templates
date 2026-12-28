import { MerchantGatewayAccountCheck } from "../../../../../components/merchant-gateway-account-check";
import {
  parseGatewayAccountCheck,
  type GatewayAccountCheck,
} from "../../../../../lib/gateway-account-check-state";
import {
  MoyasarWebhookOnboarding,
  type MoyasarOnboardingStatus,
} from "../../../../../components/moyasar-webhook-onboarding";
import { message } from "@bubbles/locale/merchant-messages";
import { MerchantGatewayActivation } from "../../../../../components/merchant-gateway-activation";
import { notFound } from "next/navigation";
import Link from "next/link";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../../lib/medusa-admin";
import { gatewayGuide } from "../../../../../lib/payment-gateways";
import { MerchantShell } from "../../../../../components/merchant-shell";
import { MerchantGatewayDraft } from "../../../../../components/merchant-gateway-draft";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; gateway: string }>;
  searchParams: Promise<{ environment?: string | string[] }>;
}) {
  const { locale, gateway } = await params;
  if (!isLocale(locale) || !["stripe", "iyzico", "moyasar"].includes(gateway))
    notFound();
  await requireMerchant(locale);
  const query = await searchParams,
    environment = query.environment ?? "test";
  if (environment !== "test" && environment !== "live") notFound();
  const guide = gatewayGuide(gateway)!;
  let draft: { revision: number; state: "configured" | "disabled" } | undefined;
  try {
    const result = await admin<{
      gateway: string;
      environment: string;
      revision: number;
      state: "configured" | "disabled";
      draft_only: boolean;
      activation_allowed: boolean;
    }>(`/payment-gateways/${gateway}?environment=${environment}`);
    if (
      result.gateway === gateway &&
      result.environment === environment &&
      result.draft_only === true &&
      result.activation_allowed === false &&
      Number.isSafeInteger(result.revision) &&
      result.revision >= 0 &&
      ["configured", "disabled"].includes(result.state)
    )
      draft = result;
  } catch {}
  let selection:
    | {
        revision: number;
        state: string;
        gateway: string | null;
        environment: "test";
        mode: "test";
        scope: "merchant_checkout";
        selected_draft_revision: number | null;
        saved_credentials_in_use: boolean;
        rotation_available: boolean;
        stepup_retry_after_seconds: number;
        gateways: {
          gateway: string;
          draft_revision: number;
          verification: string;
          verification_fresh: boolean;
        }[];
      }
    | undefined;
  if (environment === "test")
    try {
      const result = await admin<NonNullable<typeof selection>>(
        "/merchant-payment-selection",
      );
      if (
        result.environment !== "test" ||
        result.mode !== "test" ||
        result.scope !== "merchant_checkout" ||
        !Number.isSafeInteger(result.revision) ||
        result.revision < 0 ||
        !["enabled", "disabled"].includes(result.state) ||
        typeof result.saved_credentials_in_use !== "boolean" ||
        typeof result.rotation_available !== "boolean" ||
        !Array.isArray(result.gateways)
      )
        throw Error();
      selection = result;
    } catch {}
  let accountCheck: GatewayAccountCheck | undefined;
  if (environment === "live" && draft?.state === "configured")
    try {
      const result = parseGatewayAccountCheck(
        await admin(`/payment-gateways/${gateway}/check?environment=live`),
      );
      if (
        result.gateway === gateway &&
        result.environment === environment &&
        result.draft_revision === draft.revision
      )
        accountCheck = result;
    } catch {}
  let onboarding: MoyasarOnboardingStatus | undefined;
  if (gateway === "moyasar" && environment === "test")
    try {
      onboarding = await admin("/moyasar-webhook-onboarding");
    } catch {
      onboarding = { enabled: false, state: "unavailable" };
    }
  return (
    <MerchantShell locale={locale} active="payments">
      <h1>
        {guide.name} — {message(locale, "m0774")}
      </h1>
      <p>{guide.account[locale]}</p>
      <nav
        aria-label={message(locale, "m0775")}
        style={{ display: "flex", gap: "1rem" }}
      >
        {(["test", "live"] as const).map((mode) => (
          <Link
            key={mode}
            href={`/${locale}/payments/setup/${gateway}?environment=${mode}`}
            aria-current={mode === environment ? "page" : undefined}
          >
            {mode === "test"
              ? message(locale, "m0208")
              : message(locale, "m0776")}
          </Link>
        ))}
      </nav>
      {draft ? (
        <MerchantGatewayDraft
          key={`${gateway}:${environment}:${draft.revision}`}
          gateway={gateway as "stripe" | "iyzico" | "moyasar"}
          environment={environment}
          revision={draft.revision}
          connectionState={draft.state}
          locale={locale}
        />
      ) : (
        <p role="alert">{message(locale, "m0777")}</p>
      )}
      {accountCheck && (
        <MerchantGatewayAccountCheck
          key={`account:${gateway}:${environment}:${accountCheck.draft_revision}`}
          locale={locale}
          initial={accountCheck}
        />
      )}
      {environment === "live" &&
      draft?.state === "configured" &&
      !accountCheck ? (
        <p role="alert">
          {locale === "ar"
            ? "تعذر تحميل حالة فحص الحساب. أعد تحميل الصفحة قبل المتابعة."
            : locale === "tr"
              ? "Hesap kontrol durumu yüklenemedi. Devam etmeden önce sayfayı yeniden yükleyin."
              : "Account-check status could not be loaded. Reload the page before continuing."}
        </p>
      ) : null}
      {selection && draft && (
        <MerchantGatewayActivation
          key={`selection:${gateway}:${draft.revision}`}
          locale={locale}
          gateway={gateway}
          draftRevision={draft.revision}
          revision={selection.revision}
          selected={selection.gateway}
          checkoutState={selection.state === "enabled" ? "enabled" : "disabled"}
          activeDraftRevision={selection.selected_draft_revision}
          currentSaved={selection.saved_credentials_in_use}
          rotationAvailable={selection.rotation_available}
          draftConfigured={draft.state === "configured"}
          initialCooldownSeconds={
            Number.isSafeInteger(selection.stepup_retry_after_seconds)
              ? Math.max(0, Math.min(900, selection.stepup_retry_after_seconds))
              : 0
          }
          verificationFresh={
            selection.gateways.find((item) => item.gateway === gateway)
              ?.verification_fresh === true
          }
          verification={
            selection.gateways.find((item) => item.gateway === gateway)
              ?.verification || "not_checked"
          }
        />
      )}
      {environment === "test" && draft && !selection ? (
        <p role="alert">
          {locale === "ar"
            ? "تعذر تحميل حالة الدفع. أعد تحميل الصفحة قبل تغيير الحساب المستخدم."
            : locale === "tr"
              ? "Ödeme durumu yüklenemedi. Kullanılan hesabı değiştirmeden önce sayfayı yeniden yükleyin."
              : "Payment status could not be loaded. Reload before changing the account in use."}
        </p>
      ) : null}
      {onboarding && (
        <MoyasarWebhookOnboarding locale={locale} status={onboarding} />
      )}
      <p>
        <a
          href={guide.dashboard}
          target="_blank"
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
        >
          {message(locale, "m0778")}
        </a>
      </p>
      <Link href={`/${locale}/payments?gateway=${gateway}#gateway-steps`}>
        {message(locale, "m0779")}
      </Link>
    </MerchantShell>
  );
}
