import { message } from "@bubbles/locale/merchant-messages";
import { admin } from "../lib/medusa-admin";
export async function OrderEmailStatus({
  locale,
}: {
  locale: "en" | "ar" | "tr";
}) {
  const ar = locale === "ar";
  let data:
    | {
        enabled: boolean;
        shipment_enabled?: boolean;
        lifecycle_enabled?: boolean;
        native_enabled?: boolean;
        refund_enabled?: boolean;
        provider?: "brevo" | "sendgrid";
        deliveries: {
          order_id: string;
          kind: string;
          state: string;
          created_at: string;
          accepted_at: string | null;
        }[];
      }
    | undefined;
  try {
    data = await admin("/order-emails");
  } catch {}
  const lifecycleLabels: Record<string, [string, string, string]> = {
    sent: ["Shipment sent", "تم إرسال شحنة", "Gönderi gönderildi"],
    delivered: ["Delivery recorded", "تم تسجيل التسليم", "Teslimat kaydedildi"],
    return_requested: [
      "Return request received",
      "تم استلام طلب الإرجاع",
      "İade talebi alındı",
    ],
    return_approve: [
      "Return approved",
      "تمت الموافقة على الإرجاع",
      "İade onaylandı",
    ],
    return_reject: ["Return declined", "تم رفض الإرجاع", "İade reddedildi"],
    return_inspect: [
      "Return inspected",
      "تم فحص الإرجاع",
      "İade kontrol edildi",
    ],
    refund_recorded: [
      "Refund recorded",
      "تم تسجيل الاسترداد",
      "Para iadesi kaydedildi",
    ],
  };
  return (
    <section className="m-panel m-content">
      <h2>{message(locale, "m0497")}</h2>
      <p>{message(locale, "m0498")}</p>
      <p>
        {message(locale, "m0499")}
        {data?.enabled && data.provider
          ? ` · ${data.provider === "brevo" ? "Brevo" : "SendGrid"}`
          : ""}
      </p>
      {data?.enabled && !data.shipment_enabled && !data.lifecycle_enabled && (
        <p>{message(locale, "m0500")}</p>
      )}
      {data?.enabled && !data.native_enabled && (
        <p>{message(locale, "m0501")}</p>
      )}
      {data?.enabled && !data.refund_enabled && !data.lifecycle_enabled && (
        <p>{message(locale, "m0502")}</p>
      )}
      {!data ? (
        <p role="status">{message(locale, "m0503")}</p>
      ) : !data.enabled ? (
        <p>{message(locale, "m0504")}</p>
      ) : !data.deliveries.length ? (
        <p>{message(locale, "m0505")}</p>
      ) : (
        <ul>
          {data.deliveries.map((d) => (
            <li
              key={`${d.order_id}:${d.kind}:${d.created_at}`}
              style={{ overflowWrap: "anywhere" }}
            >
              <bdi dir="ltr">{d.order_id}</bdi>
              {" · "}
              {lifecycleLabels[d.kind]
                ? lifecycleLabels[d.kind][
                    locale === "ar" ? 1 : locale === "tr" ? 2 : 0
                  ]
                : d.kind === "shipped-v1"
                  ? message(locale, "m0506")
                  : d.kind === "refund-result-v1"
                    ? message(locale, "m0507")
                    : message(locale, "m0508")}
              {" — "}
              {d.state === "accepted"
                ? message(locale, "m0509")
                : d.state === "review"
                  ? message(locale, "m0510")
                  : message(locale, "m0511")}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
