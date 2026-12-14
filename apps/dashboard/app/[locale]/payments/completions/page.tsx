import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../components/merchant-shell";
type Diagnostics = {
  enabled: boolean;
  has_more: boolean;
  completions: {
    id: string;
    cart_id: string;
    session_id: string;
    state: string;
    order_recorded: boolean;
    barrier_occupied: boolean;
    deleted: boolean;
    created_at: string;
    updated_at: string;
  }[];
};
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ cart_id?: string; page?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const t = (en: string, ar: string) => (locale === "ar" ? ar : en);
  const query = await searchParams;
  const cart = typeof query.cart_id === "string" ? query.cart_id.trim() : "";
  const valid = !cart || /^cart_[A-Za-z0-9]+$/.test(cart);
  const page =
    typeof query.page === "string" && /^[1-9][0-9]{0,3}$/.test(query.page)
      ? Math.min(5001, Number(query.page))
      : 1;
  let data: Diagnostics | undefined;
  if (valid)
    try {
      data = await admin<Diagnostics>(
        `/checkout-completions?offset=${(page - 1) * 20}${cart ? `&cart_id=${encodeURIComponent(cart)}` : ""}`,
      );
    } catch {}
  const href = (p: number) =>
    `/${locale}/payments/completions?page=${p}${cart ? `&cart_id=${encodeURIComponent(cart)}` : ""}`;
  const state = (s: string) =>
    ({
      completing: t(
        "Dispatch recorded — outcome not confirmed",
        "سُجّل بدء التنفيذ — النتيجة غير مؤكدة",
      ),
      finished: t("Completion recorded", "إتمام الطلب مسجّل"),
      needs_review: t("Reconciliation required", "تتطلب مطابقة"),
    })[s] || t("Unknown — review required", "غير معروف — يتطلب مراجعة");
  return (
    <MerchantShell locale={locale} active="payments">
      <div className="space-y-6">
        <div>
          <Link href={`/${locale}/payments`}>{t("Payments", "المدفوعات")}</Link>
          <h1 className="mt-3 text-2xl font-semibold">
            {t("Checkout completion diagnostics", "تشخيص إتمام الطلبات")}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {t(
              "Read-only local records. Occupied does not mean orphaned; recorded completion is not a fresh settlement or fulfillment check.",
              "سجلات محلية للقراءة فقط. الحاجز المشغول لا يعني توقف صاحبه، وتسجيل الإتمام ليس فحصاً حديثاً للتسوية أو التنفيذ.",
            )}
          </p>
        </div>
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            {t("Cart ID (optional)", "معرّف السلّة (اختياري)")}
            <input
              className="mt-1 block rounded-lg border p-2"
              name="cart_id"
              defaultValue={valid ? cart : ""}
              maxLength={100}
              dir="ltr"
            />
          </label>
          <button className="rounded-lg border px-4 py-2">
            {t("Filter", "تصفية")}
          </button>
        </form>
        {!valid ? (
          <p role="alert">
            {t("Enter a valid cart ID.", "أدخل معرّف سلّة صالحاً.")}
          </p>
        ) : !data ? (
          <p role="alert">
            {t(
              "Diagnostics unavailable. Do not infer success or retry an uncertain completion.",
              "التشخيص غير متاح. لا تفترض النجاح ولا تكرر عملية إتمام غير مؤكدة.",
            )}
          </p>
        ) : !data.enabled ? (
          <p>
            {t(
              "Checkout coordination is disabled. No pending tables were queried.",
              "تنسيق الدفع معطّل. لم تُقرأ الجداول التي تنتظر الترحيل.",
            )}
          </p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr>
                    {[
                      t("Cart / completion", "السلّة / الإتمام"),
                      t("State", "الحالة"),
                      t("Local evidence", "الأدلة المحلية"),
                      t("Updated", "آخر تحديث"),
                    ].map((h) => (
                      <th className="p-3 text-start" key={h}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.completions.map((row) => (
                    <tr key={row.id} className="border-t">
                      <td className="p-3">
                        <div dir="ltr" className="break-all font-mono text-xs">
                          {row.cart_id}
                          <br />
                          {row.id}
                          <br />
                          {row.session_id}
                        </div>
                      </td>
                      <td className="p-3">
                        {state(row.state)}
                        {row.deleted && (
                          <p>
                            {t(
                              "Soft-deleted record — review",
                              "سجل محذوف منطقياً — يتطلب مراجعة",
                            )}
                          </p>
                        )}
                      </td>
                      <td className="p-3">
                        <p>
                          {row.barrier_occupied
                            ? t("Cart barrier occupied", "حاجز السلّة مشغول")
                            : t(
                                "No occupied cart barrier found",
                                "لم يُعثر على حاجز سلّة مشغول",
                              )}
                        </p>
                        <p>
                          {row.order_recorded
                            ? t(
                                "Order identity recorded locally",
                                "هوية الطلب مسجّلة محلياً",
                              )
                            : t(
                                "No order identity recorded",
                                "لم تُسجّل هوية طلب",
                              )}
                        </p>
                      </td>
                      <td className="p-3" dir="ltr">
                        {row.updated_at}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.completions.length && (
                <p className="p-4">
                  {t(
                    "No completion records in this view.",
                    "لا توجد سجلات إتمام في هذا العرض.",
                  )}
                </p>
              )}
            </div>
            <nav className="flex gap-4">
              {page > 1 && (
                <Link href={href(page - 1)}>{t("Previous", "السابق")}</Link>
              )}
              {data.has_more && page < 5001 && (
                <Link href={href(page + 1)}>{t("Next", "التالي")}</Link>
              )}
            </nav>
          </>
        )}
        <section className="rounded-xl border p-4">
          <h2 className="font-semibold">
            {t("Before any recovery", "قبل أي استرداد تشغيلي")}
          </h2>
          <ol className="mt-2 list-inside list-decimal space-y-2 text-sm">
            <li>
              {t(
                "Stop and identify all original writers and workflow continuations.",
                "أوقف وحدد جميع عمليات الكتابة الأصلية واستمرارات سير العمل.",
              )}
            </li>
            <li>
              {t(
                "Reconcile the provider payment, cart snapshot, native order links and inventory effects.",
                "طابق دفعة المزوّد ولقطة السلّة وروابط الطلب وآثار المخزون.",
              )}
            </li>
            <li>
              {t(
                "Use the approved audited deployment recovery procedure. Do not clear barriers, adopt partial orders or retry from this page.",
                "استخدم إجراء الاسترداد التشغيلي المعتمد والمدقّق. لا تفرّغ الحواجز ولا تعتمد طلبات جزئية ولا تكرر التنفيذ من هذه الصفحة.",
              )}
            </li>
          </ol>
        </section>
      </div>
    </MerchantShell>
  );
}
