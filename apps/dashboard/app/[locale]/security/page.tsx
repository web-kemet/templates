import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { requireMerchant, admin } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
import { MerchantRecovery } from "../../../components/merchant-recovery";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await requireMerchant(locale),
    ar = locale === "ar";
  let status: { email_verified: boolean } | undefined;
  if (process.env.MERCHANT_AUTH_EMAIL_ENABLED === "true") {
    try {
      status = await admin("/merchant-security");
    } catch {
      /* Unavailable is not unverified. */
    }
  }
  return (
    <MerchantShell locale={locale} active="settings">
      <h1>{ar ? "أمان الحساب" : "Account security"}</h1>
      <section className="m-panel">
        <h2>{ar ? "تأكيد البريد الإلكتروني" : "Email verification"}</h2>
        <p dir="ltr">{user.email}</p>
        <p>
          {!status
            ? ar
              ? "الحالة غير متاحة."
              : "Status unavailable."
            : status.email_verified
              ? ar
                ? "تم تأكيد البريد الإلكتروني."
                : "Email address verified."
              : ar
                ? "لم يتم تأكيد هذا البريد بعد."
                : "This email has not been verified yet."}
        </p>
        {status && !status.email_verified && (
          <MerchantRecovery locale={locale} mode="verification-request" />
        )}
        <p>
          {ar
            ? "التأكيد يثبت ملكية البريد فقط ولا يغيّر صلاحيات الموظف. لا يمنع استعادة كلمة المرور."
            : "Verification proves mailbox ownership only; it does not change staff permissions or prevent password recovery."}
        </p>
        <p>
          <a href={`/${locale}/forgot-password`}>
            {ar ? "استعادة كلمة المرور" : "Reset password"}
          </a>
        </p>
      </section>
    </MerchantShell>
  );
}
