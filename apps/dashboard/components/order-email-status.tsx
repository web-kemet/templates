import { admin } from "../lib/medusa-admin";
export async function OrderEmailStatus({ locale }: { locale: "en" | "ar" }) {
  const ar = locale === "ar",
    t = (en: string, a: string) => (ar ? a : en);
  let data:
    | {
        enabled: boolean;
        provider?: "brevo" | "sendgrid";
        deliveries: {
          order_id: string;
          state: string;
          created_at: string;
          accepted_at: string | null;
        }[];
      }
    | undefined;
  try {
    data = await admin("/order-emails");
  } catch {}
  return (
    <section className="m-panel m-content">
      <h2>{t("Paid-order email status", "حالة رسائل الطلبات المدفوعة")}</h2>
      <p>
        {t(
          "Staging paid-admission receipts only. Provider acceptance is not inbox delivery. Unknown outcomes are not automatically resent; check the configured provider before any manual follow-up. Shipment/refund messages are not included.",
          "إيصالات الطلبات المسجّلة محاسبياً في الاختبار فقط. قبول مزود البريد لا يؤكد وصول الرسالة. لا تُعاد المحاولات غير المؤكدة تلقائياً؛ راجع مزود البريد قبل أي متابعة يدوية. لا تشمل رسائل الشحن أو الاسترداد.",
        )}
      </p>
      <p>
        {t(
          "Email delivery options: Brevo or SendGrid, selected during installation. No automatic provider failover.",
          "خيارات إرسال البريد: بريفو أو سندغريد، تُختار عند التثبيت. لا يوجد تبديل تلقائي بين المزودين.",
        )}
        {data?.enabled && data.provider
          ? ` · ${data.provider === "brevo" ? "Brevo" : "SendGrid"}`
          : ""}
      </p>
      {!data ? (
        <p role="status">
          {t("Email status unavailable.", "حالة الرسائل غير متاحة.")}
        </p>
      ) : !data.enabled ? (
        <p>{t("Order emails are disabled.", "رسائل الطلبات معطّلة.")}</p>
      ) : !data.deliveries.length ? (
        <p>
          {t(
            "No email dispatches recorded yet.",
            "لا توجد محاولات إرسال مسجّلة بعد.",
          )}
        </p>
      ) : (
        <ul>
          {data.deliveries.map((d) => (
            <li key={d.order_id} style={{ overflowWrap: "anywhere" }}>
              <bdi dir="ltr">{d.order_id}</bdi>
              {" — "}
              {d.state === "accepted"
                ? t(
                    "Accepted by email provider — delivery unverified",
                    "قُبلت لدى مزود البريد — الوصول غير مؤكد",
                  )
                : d.state === "review"
                  ? t(
                      "Source requires review — not sent",
                      "المصدر يحتاج مراجعة — لم تُرسل",
                    )
                  : t(
                      "Outcome unknown — do not resend",
                      "النتيجة غير مؤكدة — لا تُعد الإرسال",
                    )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
