import { notFound, redirect } from "next/navigation";
import { currentCustomer, customerToken } from "../../../../../lib/customer";
import { store } from "../../../../../lib/commerce";
import { requestReturn } from "../../../../../lib/customer-actions";
export const dynamic = "force-dynamic";
export const metadata = {
  referrer: "no-referrer" as const,
  robots: { index: false, follow: false },
};
type Data = {
  order: {
    id: string;
    display_id: number;
    created_at: string;
    currency_code: string;
    status: string;
    original_total: string;
    current_total: string;
    paid_total: string;
    refunded_total: string;
  };
  items: {
    id: string;
    title: string;
    quantity: string;
    shipped_quantity: string;
  }[];
  shipments: {
    id: string;
    shipped_at: string | null;
    delivered_at: string | null;
    canceled_at: string | null;
  }[];
  returns: { request_id: string; action: string; created_at: string }[];
  requests: {
    id: string;
    line_item_id: string;
    quantity: number;
    created_at: string;
  }[];
  refunds: {
    amount: string;
    status: string;
    created_at: string;
    recorded_at: string | null;
  }[];
  return_requests_enabled: boolean;
};
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { locale, id } = await params;
  if (
    (locale !== "en" && locale !== "ar") ||
    !/^order_[A-Za-z0-9]{1,100}$/.test(id)
  )
    notFound();
  if (!(await currentCustomer())) redirect(`/${locale}/account`);
  const token = await customerToken(),
    ar = locale === "ar",
    t = (en: string, a: string) => (ar ? a : en);
  let data: Data;
  try {
    data = await store<Data>(`/customer-orders/${id}`, undefined, "GET", token);
  } catch {
    return (
      <main className="f-wrap">
        <p role="alert">
          {t(
            "Order unavailable. Reload or contact the store.",
            "الطلب غير متاح. أعد التحميل أو تواصل مع المتجر.",
          )}
        </p>
        <a href={`/${locale}/account`}>{t("My account", "حسابي")}</a>
      </main>
    );
  }
  const query = await searchParams;
  const state = (s: string) =>
    ({
      pending: t("Processing", "قيد المعالجة"),
      completed: t("Completed", "مكتمل"),
      canceled: t("Cancelled", "ملغى"),
      archived: t("Archived", "مؤرشف"),
      request: t("Return requested", "طلب إرجاع"),
      approve: t("Return approved", "تمت الموافقة على الإرجاع"),
      reject: t("Return declined", "تم رفض الإرجاع"),
      inspect: t("Returned items inspected", "تم فحص المرتجعات"),
      recorded: t("Refund recorded", "تم تسجيل الاسترداد"),
      processing: t(
        "Refund processing — do not submit again",
        "الاسترداد قيد المعالجة — لا تُعد الإرسال",
      ),
    })[s] || t("Recorded status", "حالة مسجلة");
  const date = (s: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(new Date(s));
  return (
    <main className="f-wrap">
      <a href={`/${locale}/account#orders`}>
        {t("Back to my orders", "العودة إلى طلباتي")}
      </a>
      <h1>
        {t("Order", "الطلب")} #{data.order.display_id}
      </h1>
      <section className="f-panel">
        <p>
          {state(data.order.status)} · {date(data.order.created_at)} UTC
        </p>
        <dl>
          {[
            [t("Original total", "الإجمالي الأصلي"), data.order.original_total],
            [t("Current total", "الإجمالي الحالي"), data.order.current_total],
            [t("Paid", "المدفوع"), data.order.paid_total],
            [t("Refunded", "المسترد"), data.order.refunded_total],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <bdi>
                  {value} {data.order.currency_code.toUpperCase()}
                </bdi>
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="f-panel">
        <h2>{t("Items and shipping", "المنتجات والشحن")}</h2>
        <ul>
          {data.items.map((i) => (
            <li key={i.id}>
              {i.title} — {t("Ordered", "المطلوب")}: <bdi>{i.quantity}</bdi>;{" "}
              {t("Shipped", "المشحون")}: <bdi>{i.shipped_quantity}</bdi>
            </li>
          ))}
        </ul>
        {data.shipments.map((s, i) => (
          <p key={s.id}>
            {t("Shipment", "الشحنة")} {i + 1}:{" "}
            {s.canceled_at
              ? t("Cancelled", "ملغاة")
              : s.delivered_at
                ? `${t("Delivered", "تم التسليم")} — ${date(s.delivered_at)}`
                : s.shipped_at
                  ? `${t("Sent", "تم الإرسال")} — ${date(s.shipped_at)}`
                  : t("Preparing", "قيد التجهيز")}
          </p>
        ))}
        {!data.shipments.length && (
          <p>{t("No shipment recorded yet.", "لم تُسجل شحنة بعد.")}</p>
        )}
      </section>
      <section className="f-panel">
        <h2>{t("Returns and refunds", "الإرجاع والاسترداد")}</h2>
        {query.return && (
          <p role="status">
            {query.return === "requested"
              ? t(
                  "Request received for merchant review. This is not an approval or refund.",
                  "تم استلام الطلب لمراجعة التاجر. ليس موافقة أو استرداداً.",
                )
              : t(
                  "Request unavailable. Reload or contact the store; a request may already exist.",
                  "الطلب غير متاح. أعد التحميل أو تواصل مع المتجر؛ قد يوجد طلب بالفعل.",
                )}
          </p>
        )}
        {data.requests.map((r) => (
          <p key={r.id}>
            {t(
              "Customer return request received",
              "تم استلام طلب إرجاع العميل",
            )}{" "}
            — {date(r.created_at)} ·{" "}
            {data.items.find((i) => i.id === r.line_item_id)?.title} ×{" "}
            {r.quantity}
          </p>
        ))}
        {data.returns.map((e, i) => (
          <p key={i}>
            {state(e.action)} — {date(e.created_at)}
          </p>
        ))}
        {data.refunds.map((r, i) => (
          <p key={i}>
            {state(r.status)} —{" "}
            <bdi>
              {r.amount} {data.order.currency_code.toUpperCase()}
            </bdi>{" "}
            — {date(r.recorded_at || r.created_at)}
          </p>
        ))}
        <p>
          {t(
            "Approval, physical receipt and refund are separate steps. A recorded refund is not a promise of bank settlement timing. For changes to a request, contact the store.",
            "الموافقة والاستلام الفعلي والاسترداد خطوات منفصلة. تسجيل الاسترداد لا يضمن وقت وصوله للبنك. لتغيير الطلب تواصل مع المتجر.",
          )}
        </p>
        {data.return_requests_enabled &&
          data.items
            .filter(
              (i) =>
                Number(i.shipped_quantity) > 0 &&
                !data.requests.some((r) => r.line_item_id === i.id),
            )
            .map((i) => (
              <form action={requestReturn} className="f-address" key={i.id}>
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="order_id" value={id} />
                <input type="hidden" name="line_item_id" value={i.id} />
                <label>
                  {i.title}
                  <input
                    type="number"
                    name="quantity"
                    min="1"
                    max={i.shipped_quantity}
                    step="1"
                    required
                    defaultValue="1"
                  />
                </label>
                <label>
                  <input type="checkbox" name="confirm" value="yes" required />
                  {t(
                    "Request merchant review only; no immediate refund.",
                    "طلب مراجعة التاجر فقط؛ دون استرداد فوري.",
                  )}
                </label>
                <button className="f-btn">
                  {t("Request a return", "طلب إرجاع")}
                </button>
              </form>
            ))}
        {!data.return_requests_enabled && (
          <p>
            {t(
              "Contact the store to request a return for this order.",
              "تواصل مع المتجر لطلب إرجاع هذا الطلب.",
            )}
          </p>
        )}
      </section>
    </main>
  );
}
