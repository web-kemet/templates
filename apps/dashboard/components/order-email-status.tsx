import { admin } from "../lib/medusa-admin";
export async function OrderEmailStatus({ locale }: { locale: "en" | "ar" }) {
  const ar = locale === "ar",
    t = (en: string, a: string) => (ar ? a : en);
  let data:
    | {
        enabled: boolean;
        shipment_enabled?: boolean;
        native_enabled?: boolean;
        refund_enabled?: boolean;
        provider?: "brevo" | "sendgrid";
        deliveries: {
          order_id: string;
          kind:
            | "paid-v1"
            | "shipped-v1"
            | "native-paid-v1"
            | "refund-result-v1";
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
      <h2>{t("Order email status", "حالة رسائل الطلبات")}</h2>
      <p>
        {t(
          "Staging paid-admission, captured-card and committed manual-shipment receipts. Provider acceptance is not inbox delivery. Unknown outcomes are not automatically resent; check the configured provider before any manual follow-up. Confirmed full-refund/cancellation notices require separate staging opt-in.",
          "إيصالات الطلبات المسجّلة محاسبياً ودفعات البطاقات المحصّلة وتأكيدات الشحن اليدوي المثبّتة في الاختبار. قبول مزود البريد لا يؤكد وصول الرسالة. لا تُعاد المحاولات غير المؤكدة تلقائياً؛ راجع مزود البريد قبل أي متابعة يدوية. تتطلب إشعارات الإلغاء والاسترداد الكامل المؤكد تفعيل الاختبار بشكل مستقل.",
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
      {data?.enabled && !data.shipment_enabled && (
        <p>{t("Shipment emails are disabled.", "رسائل الشحن معطّلة.")}</p>
      )}
      {data?.enabled && !data.native_enabled && (
        <p>
          {t(
            "Native captured-card receipts are disabled.",
            "إيصالات البطاقات المحصّلة معطّلة.",
          )}
        </p>
      )}
      {data?.enabled && !data.refund_enabled && (
        <p>
          {t(
            "Refund/cancellation notices are disabled.",
            "إشعارات الاسترداد والإلغاء معطّلة.",
          )}
        </p>
      )}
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
            <li
              key={`${d.order_id}:${d.kind}`}
              style={{ overflowWrap: "anywhere" }}
            >
              <bdi dir="ltr">{d.order_id}</bdi>
              {" · "}
              {d.kind === "shipped-v1"
                ? t("Marked as sent", "سُجّل الإرسال")
                : d.kind === "refund-result-v1"
                  ? t(
                      "Refund / cancellation recorded",
                      "سُجّل الاسترداد / الإلغاء",
                    )
                  : t("Payment recorded", "سُجّلت الدفعة")}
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
