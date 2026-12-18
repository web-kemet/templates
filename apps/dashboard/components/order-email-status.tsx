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
      <h2>{message(locale, "m0497")}</h2>
      <p>{message(locale, "m0498")}</p>
      <p>
        {message(locale, "m0499")}
        {data?.enabled && data.provider
          ? ` · ${data.provider === "brevo" ? "Brevo" : "SendGrid"}`
          : ""}
      </p>
      {data?.enabled && !data.shipment_enabled && (
        <p>{message(locale, "m0500")}</p>
      )}
      {data?.enabled && !data.native_enabled && (
        <p>{message(locale, "m0501")}</p>
      )}
      {data?.enabled && !data.refund_enabled && (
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
              key={`${d.order_id}:${d.kind}`}
              style={{ overflowWrap: "anywhere" }}
            >
              <bdi dir="ltr">{d.order_id}</bdi>
              {" · "}
              {d.kind === "shipped-v1"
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
