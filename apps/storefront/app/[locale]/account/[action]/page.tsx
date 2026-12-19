import { notFound } from "next/navigation";
import { CustomerRecovery } from "../../../../components/customer-recovery";
export const dynamic = "force-dynamic";
export const metadata = {
  referrer: "no-referrer" as const,
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; action: string }>;
}) {
  const { locale, action } = await params;
  if (
    (locale !== "en" && locale !== "ar") ||
    !["forgot-password", "reset-password", "verify-email"].includes(action)
  )
    notFound();
  const mode =
    action === "forgot-password"
      ? "reset-request"
      : action === "reset-password"
        ? "reset-confirm"
        : "verify-confirm";
  return (
    <main className="f-wrap">
      <section className="f-panel">
        <h1>{locale === "ar" ? "أمان الحساب" : "Account security"}</h1>
        <CustomerRecovery
          locale={locale}
          mode={mode}
          enabled={process.env.CUSTOMER_AUTH_EMAIL_ENABLED === "true"}
        />
        <a href={`/${locale}/account`}>
          {locale === "ar" ? "العودة إلى الحساب" : "Back to account"}
        </a>
      </section>
    </main>
  );
}
