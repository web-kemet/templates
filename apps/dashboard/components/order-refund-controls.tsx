import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { admin, requireMerchant } from "../lib/medusa-admin";
import { MerchantSubmit } from "./merchant-submit";
type NativeOrder = {
  id: string;
  display_id: number;
  amount: string;
  currency_code: string;
  provider_id: string;
  status: string;
  shipped: boolean;
  revision: string;
  refund: null | { id: string; kind: string; state: string; outcome: string };
};
export async function OrderRefundControls({ locale }: { locale: "en" | "ar" }) {
  const t = (en: string, ar: string) => (locale === "ar" ? ar : en);
  let data: { orders: NativeOrder[] } | undefined;
  try {
    data = await admin("/merchant-order-refunds");
  } catch {}
  async function execute(form: FormData) {
    "use server";
    await requireMerchant(locale);
    let result = "refund_reload";
    try {
      const id = String(form.get("order_id") || "");
      if (!/^order_[A-Za-z0-9]+$/.test(id)) throw Error();
      const response = await admin<{ state: string }>(
        `/merchant-order-operations/${id}/refund`,
        {
          kind: form.get("kind"),
          command_id: form.get("command_id"),
          revision: form.get("revision"),
          confirmation: form.get("confirmation"),
          password: form.get("password"),
          mfa_code: form.get("mfa_code") || "",
        },
      );
      result =
        response.state === "canceled" || response.state === "refunded"
          ? "refund_finished"
          : "refund_pending";
    } catch {}
    redirect(`/${locale}/orders?result=${result}`);
  }
  async function reconcile(form: FormData) {
    "use server";
    await requireMerchant(locale);
    let result = "refund_reload";
    try {
      const id = String(form.get("refund_id") || "");
      if (!/^mrf_[a-f0-9]{64}$/.test(id)) throw Error();
      const response = await admin<{ state: string }>(
        `/merchant-order-refunds/${id}/reconcile`,
        {
          confirmation: form.get("confirmation"),
          password: form.get("password"),
          mfa_code: form.get("mfa_code") || "",
        },
      );
      result =
        response.state === "canceled" || response.state === "refunded"
          ? "refund_finished"
          : "refund_pending";
    } catch {}
    redirect(`/${locale}/orders?result=${result}`);
  }
  const stepup = (
    <>
      <label className="block">
        {t("Current password", "كلمة المرور الحالية")}{" "}
        <input
          type="password"
          name="password"
          required
          autoComplete="current-password"
          maxLength={128}
        />
      </label>
      <label className="block">
        {t("MFA code, if enabled", "رمز التحقق إن كان مفعّلاً")}{" "}
        <input
          name="mfa_code"
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9]{6,8}"
          maxLength={8}
        />
      </label>
    </>
  );
  const label = (state: string) =>
    ({
      refunded: t("Refunded — accounting recorded", "مسترد — سُجّلت المحاسبة"),
      canceled: t("Canceled and refunded", "ملغى ومسترد"),
      refund_pending: t(
        "Refund pending — do not resubmit",
        "الاسترداد قيد المطابقة — لا تُعد الإرسال",
      ),
      review_required: t(
        "Provider review required — no new refund",
        "يلزم مراجعة المزوّد — لا تنشئ استرداداً جديداً",
      ),
    })[state] || t("Unknown — review required", "غير معروف — يلزم المراجعة");
  return (
    <section
      className="space-y-4"
      aria-label={t("Original-account refunds", "الاسترداد عبر الحساب الأصلي")}
    >
      <h2 className="text-xl font-semibold">
        {t(
          "Card / gateway refunds and cancellations",
          "استرداد وإلغاء مدفوعات البوابات",
        )}
      </h2>
      <p>
        {t(
          "Isolated staging only. Full captured amount only, through the original signed gateway account and credential version. Unshipped cancellation refunds first, then releases reservations without reducing stock. Fully shipped refunds never restock items. Partial shipments, partial refunds and returns require separate review. Crypto automatic refunds remain unsupported.",
          "بيئة اختبار معزولة فقط. يُسترد المبلغ المحصّل كاملاً عبر بوابة الدفع وحسابها وإصدار بيانات الاعتماد الأصلي. إلغاء غير المشحون يرد الأموال أولاً ثم يحرّر الحجوزات دون خصم المخزون. استرداد المشحون كاملاً لا يعيد الأصناف للمخزون. الشحن الجزئي والاسترداد الجزئي والمرتجعات تتطلب مراجعة منفصلة. الاسترداد الآلي للعملات المشفّرة غير مدعوم.",
        )}
      </p>
      <p>
        {t(
          "A timeout is not a failed refund. Reload this page and use Check original provider; this only reads status and retries local accounting, never sends another refund. If no refund is found, operator review is required. iyzico uncertain outcomes without a saved verified receipt remain provider-review cases.",
          "انتهاء المهلة لا يعني فشل الاسترداد. أعد تحميل الصفحة واستخدم التحقق من المزوّد الأصلي؛ فهو يقرأ الحالة ويعيد محاولة المحاسبة المحلية فقط، ولا يرسل استرداداً آخر. إن لم يُعثر على استرداد، تلزم مراجعة المشغّل. نتائج iyzico غير المؤكدة دون إيصال موثّق محفوظ تبقى للمراجعة لدى المزوّد.",
        )}
      </p>
      {!data ? (
        <p>
          {t(
            "Refund execution is not enabled or unavailable. No refund status can be inferred.",
            "تنفيذ الاسترداد غير مفعّل أو غير متاح. لا يمكن استنتاج حالة الاسترداد.",
          )}
        </p>
      ) : data.orders.length === 0 ? (
        <p>
          {t(
            "No captured merchant-gateway orders.",
            "لا توجد طلبات محصّلة عبر حساب بوابة التاجر.",
          )}
        </p>
      ) : (
        data.orders.map((order) => (
          <article key={order.id} className="space-y-3 rounded-xl border p-5">
            <h3 className="font-semibold">
              #{order.display_id} · {order.amount}{" "}
              {order.currency_code.toUpperCase()} ·{" "}
              {order.provider_id.replace(/^pp_/, "")}
            </h3>
            {order.refund ? (
              <>
                <p role="status">{label(order.refund.state)}</p>
                {order.refund.outcome === "unknown_do_not_resubmit" && (
                  <p>
                    {t(
                      "Provider outcome unknown. Funds may already have moved. Do not refund from a different account or create a replacement command.",
                      "نتيجة المزوّد غير معروفة. قد تكون الأموال قد حُوّلت بالفعل. لا تردّها من حساب آخر ولا تنشئ أمراً بديلاً.",
                    )}
                  </p>
                )}
                {!["canceled", "refunded"].includes(order.refund.state) && (
                  <form action={reconcile} className="space-y-3">
                    <input
                      type="hidden"
                      name="refund_id"
                      value={order.refund.id}
                    />
                    {stepup}
                    <label className="block">
                      <input
                        type="checkbox"
                        name="confirmation"
                        required
                        value="read_original_provider_only"
                      />{" "}
                      {t(
                        "Read original provider only; no new money movement.",
                        "قراءة المزوّد الأصلي فقط؛ دون تحويل أموال جديد.",
                      )}
                    </label>
                    <MerchantSubmit>
                      {t("Check original provider", "التحقق من المزوّد الأصلي")}
                    </MerchantSubmit>
                  </form>
                )}
              </>
            ) : order.status === "pending" ? (
              <form action={execute} className="space-y-3">
                <input type="hidden" name="order_id" value={order.id} />
                <input type="hidden" name="revision" value={order.revision} />
                <input
                  type="hidden"
                  name="command_id"
                  value={randomBytes(16).toString("hex")}
                />
                <input
                  type="hidden"
                  name="kind"
                  value={order.shipped ? "refund" : "cancel"}
                />
                {stepup}
                <label className="block">
                  <input
                    type="checkbox"
                    name="confirmation"
                    required
                    value="confirm_full_refund_original_account"
                  />{" "}
                  {t(
                    "Confirm refund of the full captured amount through the original account. This can move funds and cannot be undone here.",
                    "أؤكد استرداد كامل المبلغ المحصّل عبر الحساب الأصلي. قد يحوّل هذا الأموال ولا يمكن التراجع عنه هنا.",
                  )}
                </label>
                <MerchantSubmit>
                  {order.shipped
                    ? t(
                        "Refund full amount — no restock",
                        "استرداد كامل المبلغ — دون إعادة للمخزون",
                      )
                    : t(
                        "Cancel unshipped order & refund",
                        "إلغاء غير المشحون واسترداد المبلغ",
                      )}
                </MerchantSubmit>
              </form>
            ) : (
              <p>
                {t(
                  "Order is not eligible for a new refund command.",
                  "الطلب غير مؤهّل لأمر استرداد جديد.",
                )}
              </p>
            )}
          </article>
        ))
      )}
    </section>
  );
}
