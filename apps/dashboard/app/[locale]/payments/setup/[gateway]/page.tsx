import { MerchantGatewayActivation } from "../../../../../components/merchant-gateway-activation";
import { notFound } from "next/navigation";
import Link from "next/link";
import { isLocale } from "@bubbles/locale";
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
        gateways: {
          gateway: string;
          draft_revision: number;
          verification: string;
        }[];
      }
    | undefined;
  if (environment === "test")
    try {
      selection = await admin("/merchant-payment-selection");
    } catch {}
  const t = (en: string, ar: string) => (locale === "ar" ? ar : en);
  return (
    <MerchantShell locale={locale} active="payments">
      <h1>
        {guide.name} — {t("secure account draft", "مسودة حساب آمنة")}
      </h1>
      <p>{guide.account[locale]}</p>
      <nav
        aria-label={t("Credential environment", "بيئة بيانات الربط")}
        style={{ display: "flex", gap: "1rem" }}
      >
        {(["test", "live"] as const).map((mode) => (
          <Link
            key={mode}
            href={`/${locale}/payments/setup/${gateway}?environment=${mode}`}
            aria-current={mode === environment ? "page" : undefined}
          >
            {mode === "test"
              ? t("Test / sandbox", "اختبار / بيئة تجريبية")
              : t("Live credentials", "بيانات فعلية")}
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
        <p role="alert">
          {t(
            "Secure setup unavailable. An installation owner must sign in, and the deployment must enable encrypted draft storage and apply its migration. No empty draft is assumed when loading fails.",
            "الإعداد الآمن غير متاح. يجب تسجيل دخول مالك المتجر وتفعيل تخزين المسودات المشفّرة وتطبيق الترحيل في النشر. لا نفترض وجود مسودة فارغة عند فشل التحميل.",
          )}
        </p>
      )}
      {selection && draft && (
        <MerchantGatewayActivation
          key={`selection:${selection.revision}:${draft.revision}`}
          locale={locale}
          gateway={gateway}
          draftRevision={draft.revision}
          revision={selection.revision}
          selected={selection.state === "enabled" ? selection.gateway : null}
          verification={
            selection.gateways.find((item) => item.gateway === gateway)
              ?.verification || "not_checked"
          }
        />
      )}
      <p>
        <a
          href={guide.dashboard}
          target="_blank"
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
        >
          {t(
            "Open provider dashboard (new tab)",
            "افتح لوحة المزود (علامة تبويب جديدة)",
          )}
        </a>
      </p>
      <Link href={`/${locale}/payments?gateway=${gateway}#gateway-steps`}>
        {t("Back to setup checklist", "العودة إلى قائمة الإعداد")}
      </Link>
    </MerchantShell>
  );
}
