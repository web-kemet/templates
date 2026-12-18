import { OrderEmailStatus } from "../../../components/order-email-status";
import { randomBytes } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
import { OrderRefundControls } from "../../../components/order-refund-controls";
import { MerchantSubmit } from "../../../components/merchant-submit";
type Order = {
  order_id: string;
  display_id: number;
  currency_code: string;
  revision: string;
  lifecycle_state: string;
  operations: { id: string; kind: string; state: string }[];
};
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const ar = locale === "ar",
    t = (en: string, arabic: string) => (ar ? arabic : en);
  const result = (await searchParams).result;
  let data: { orders: Order[]; execution_enabled: boolean } | undefined;
  try {
    data = await admin("/merchant-order-operations");
  } catch {}
  async function request(form: FormData) {
    "use server";
    await requireMerchant(locale);
    const id = String(form.get("order_id") || "");
    let ok = false;
    try {
      if (!/^order_[A-Za-z0-9]+$/.test(id)) throw Error();
      await admin(`/merchant-order-operations/${id}`, {
        command_id: form.get("command_id"),
        revision: form.get("revision"),
        kind: form.get("kind"),
        confirmation: form.get("confirmation"),
        password: form.get("password"),
        mfa_code: form.get("mfa_code") || "",
      });
      ok = true;
    } catch {}
    redirect(`/${locale}/orders?result=${ok ? "requested" : "reload"}`);
  }
  async function dispatch(form: FormData) {
    "use server";
    await requireMerchant(locale);
    const id = String(form.get("order_id") || "");
    let ok = false;
    try {
      if (!/^order_[A-Za-z0-9]+$/.test(id)) throw Error();
      await admin(`/merchant-order-operations/${id}/dispatch`, {
        command_id: form.get("command_id"),
        revision: form.get("revision"),
        confirmation: form.get("confirmation"),
        password: form.get("password"),
        mfa_code: form.get("mfa_code") || "",
      });
      ok = true;
    } catch {}
    redirect(`/${locale}/orders?result=${ok ? "shipped" : "reload"}`);
  }
  const kindLabel = (kind: string) =>
    ({
      fulfill: t("Fulfillment", "التجهيز والشحن"),
      cancel: t("Cancellation", "الإلغاء"),
      refund: t("Refund", "الاسترداد"),
    })[kind] || kind;
  return (
    <MerchantShell locale={locale} active="orders">
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold">
          {t("Paid order operations", "إجراءات الطلبات المدفوعة")}
        </h1>
        <OrderRefundControls locale={locale} />
        <OrderEmailStatus locale={locale} />
        <h2 className="text-xl font-semibold">
          {t("Admission-accounted orders", "الطلبات المسجّلة بدفتر الاعتماد")}
        </h2>
        <p role="note">
          {t(
            "Isolated staging. Review requests never execute an action. The separate manual dispatch control records an already manually shipped full order and updates stock. It does not buy a carrier label. Shipment email runs separately only when enabled. Crypto cancellation/refund requests below are review-only. Conventional gateway execution is in the separate section above.",
            "بيئة اختبار معزولة. طلبات المراجعة لا تنفّذ أي إجراء. زر تأكيد الشحن اليدوي المنفصل يسجّل شحن الطلب كاملاً ويحدّث المخزون. لا يشتري بوليصة نقل. تُرسل رسالة الشحن بشكل منفصل فقط عند تفعيلها. طلبات إلغاء واسترداد العملات المشفّرة أدناه للمراجعة فقط. تنفيذ بوابات الدفع في القسم المنفصل أعلاه.",
          )}
        </p>
        <p>
          {t(
            "Only admission-accounted orders are listed (latest 100). Pending means no lifecycle action is recorded, not that payment is pending. Refunds must use the original gateway and merchant account; crypto refunds require separate operator reconciliation.",
            "تظهر أحدث ١٠٠ طلب مسجّل محاسبياً فقط. الانتظار يعني عدم تسجيل إجراء للطلب، وليس انتظار الدفع. يجب أن يتم الاسترداد عبر بوابة وحساب التاجر الأصليين؛ واسترداد العملات المشفّرة يحتاج مطابقة منفصلة من المشغّل.",
          )}
        </p>
        {result && (
          <p role="status">
            {result === "refund_finished"
              ? t(
                  "Refund confirmed and native accounting recorded.",
                  "تأكد الاسترداد وسُجّلت المحاسبة.",
                )
              : result === "refund_pending"
                ? t(
                    "Refund not yet fully accounted. Check its status; do not resubmit.",
                    "لم تكتمل مطابقة الاسترداد بعد. تحقّق من حالته ولا تُعد الإرسال.",
                  )
                : result === "refund_reload"
                  ? t(
                      "Response not confirmed. Reload existing refund status before any action.",
                      "الاستجابة غير مؤكدة. أعد تحميل حالة الاسترداد المسجّل قبل أي إجراء.",
                    )
                  : result === "shipped"
                    ? t(
                        "Manual shipment and stock update recorded.",
                        "سُجّل الشحن اليدوي وتحديث المخزون.",
                      )
                    : result === "requested"
                      ? t(
                          "Review request recorded. Nothing was executed.",
                          "سُجّل طلب المراجعة. لم يتم تنفيذ أي إجراء.",
                        )
                      : t(
                          "Request not confirmed. Reload and review existing requests before trying again.",
                          "لم يتم تأكيد الطلب. أعد التحميل وراجع الطلبات المسجّلة قبل المحاولة مجدداً.",
                        )}
          </p>
        )}
        {!data ? (
          <p>
            {t(
              "Order review unavailable or not enabled. No order status can be inferred.",
              "مراجعة الطلبات غير متاحة أو غير مفعّلة. لا يمكن استنتاج حالة الطلب.",
            )}
          </p>
        ) : data.orders.length === 0 ? (
          <p>{t("No accounted orders.", "لا توجد طلبات مسجّلة محاسبياً.")}</p>
        ) : (
          data.orders.map((order) => (
            <section
              key={order.order_id}
              className="rounded-xl border p-5 space-y-3"
            >
              <h2 className="font-semibold">
                #{order.display_id} · {order.currency_code.toUpperCase()}
              </h2>
              <p>
                {t("Payment recorded: paid", "الدفع المسجّل: مدفوع")} ·{" "}
                {order.lifecycle_state === "shipped"
                  ? t("Shipped manually", "تم الشحن يدوياً")
                  : order.lifecycle_state === "review_required"
                    ? t("Review required", "يتطلب مراجعة")
                    : t("Lifecycle: pending", "إجراءات الطلب: قيد الانتظار")}
              </p>
              <ul>
                {order.operations.map((op) => (
                  <li key={op.id}>
                    {kindLabel(op.kind)} —{" "}
                    {t(
                      "review required, not executed",
                      "يتطلب مراجعة، لم يُنفّذ",
                    )}
                  </li>
                ))}
              </ul>
              {data.execution_enabled &&
                order.lifecycle_state !== "shipped" &&
                !order.operations.some(
                  (op) => op.kind === "cancel" || op.kind === "refund",
                ) && (
                  <form
                    action={dispatch}
                    className="space-y-3 rounded-lg border p-4"
                  >
                    <h3 className="font-semibold">
                      {t(
                        "Confirm full manual dispatch",
                        "تأكيد الشحن اليدوي الكامل",
                      )}
                    </h3>
                    <p>
                      {t(
                        "Only use this after handing every order item to your manually arranged delivery service. The original reserved warehouse is used. No partial shipments, tracking labels or carrier purchases.",
                        "استخدم هذا بعد تسليم جميع أصناف الطلب لخدمة التوصيل المرتّبة يدوياً. يُستخدم المستودع المحجوز الأصلي. لا يدعم الشحن الجزئي أو بوالص التتبع أو شراء خدمة النقل.",
                      )}
                    </p>
                    <input
                      type="hidden"
                      name="order_id"
                      value={order.order_id}
                    />
                    <input
                      type="hidden"
                      name="revision"
                      value={order.revision}
                    />
                    <input
                      type="hidden"
                      name="command_id"
                      value={randomBytes(16).toString("hex")}
                    />
                    <label className="block">
                      {t("Current password", "كلمة المرور الحالية")}{" "}
                      <input
                        name="password"
                        type="password"
                        required
                        autoComplete="current-password"
                        maxLength={128}
                      />
                    </label>
                    <label className="block">
                      {t("MFA code, if enabled", "رمز التحقق إن كان مفعّلاً")}{" "}
                      <input
                        name="mfa_code"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="[0-9]{6,8}"
                        maxLength={8}
                      />
                    </label>
                    <label className="block">
                      <input
                        type="checkbox"
                        required
                        name="confirmation"
                        value="confirm_full_order_manually_shipped"
                      />{" "}
                      {t(
                        "Every item has been manually shipped. Record shipment and decrement reserved stock once.",
                        "تم شحن جميع الأصناف يدوياً. سجّل الشحن واخصم المخزون المحجوز مرة واحدة.",
                      )}
                    </label>
                    <MerchantSubmit className="m-primary">
                      {t(
                        "Record manual shipment & update stock",
                        "تسجيل الشحن اليدوي وتحديث المخزون",
                      )}
                    </MerchantSubmit>
                  </form>
                )}
              <form action={request} className="space-y-3">
                <input type="hidden" name="order_id" value={order.order_id} />
                <input type="hidden" name="revision" value={order.revision} />
                <input
                  type="hidden"
                  name="command_id"
                  value={randomBytes(16).toString("hex")}
                />
                <label className="block">
                  {t("Request type", "نوع الطلب")}{" "}
                  <select name="kind" required>
                    {["fulfill", "cancel", "refund"]
                      .filter(
                        (kind) =>
                          !order.operations.some((op) => op.kind === kind),
                      )
                      .map((kind) => (
                        <option key={kind} value={kind}>
                          {kindLabel(kind)}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="block">
                  {t("Current password", "كلمة المرور الحالية")}{" "}
                  <input
                    name="password"
                    type="password"
                    required
                    autoComplete="current-password"
                    maxLength={128}
                  />
                </label>
                <label className="block">
                  {t("MFA code, if enabled", "رمز التحقق إن كان مفعّلاً")}{" "}
                  <input
                    name="mfa_code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6,8}"
                    maxLength={8}
                  />
                </label>
                <label className="block">
                  <input
                    type="checkbox"
                    required
                    name="confirmation"
                    value="request_review_only_no_execution"
                  />{" "}
                  {t(
                    "I am requesting review only. No shipment or money movement will occur.",
                    "أطلب المراجعة فقط. لن يحدث شحن أو تحويل أموال.",
                  )}
                </label>
                <MerchantSubmit className="m-primary">
                  {t("Request review", "طلب مراجعة")}
                </MerchantSubmit>
              </form>
            </section>
          ))
        )}
      </div>
    </MerchantShell>
  );
}
