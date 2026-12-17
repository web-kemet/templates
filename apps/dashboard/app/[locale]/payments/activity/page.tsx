import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../components/merchant-shell";

import { recoverPaymentInvoice } from "../../../../lib/payment-actions";
import { MerchantSubmit } from "../../../../components/merchant-submit";

type Activity = {
  recovery_available: boolean;
  merchant_recovery?: boolean;
  count: number;
  notifications_truncated: boolean;
  observations_truncated: boolean;
  attempts: {
    id: string;
    revision: string;
    recovered_at: string | null;
    provider: string;
    reference: string;
    amount_minor: string;
    currency: string;
    pay_currency: string;
    state: string;
    created_at: string;
  }[];
  notifications: {
    id: string;
    attempt_id: string;
    payment_status: string;
    state: string;
    attempts: number;
    last_code: string | null;
    next_attempt_at: string | null;
    created_at: string;
  }[];
  observations: {
    id: string;
    notification_id: string;
    payment_status: string;
    verified_at: string;
    settlement_decision: string | null;
    settlement_reason: string | null;
  }[];
};
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string; notice?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const t = (en: string, ar: string) => (locale === "ar" ? ar : en);
  const query = await searchParams;
  const requested = query.page;
  const page =
    requested && /^[0-9]{1,4}$/.test(requested)
      ? Math.min(5001, Math.max(1, Number(requested)))
      : 1;
  let data: Activity | undefined;
  try {
    data = await admin<Activity>(`/payment-activity?offset=${(page - 1) * 20}`);
  } catch {}
  const state = (value: string) =>
    ({
      creating: t("Creation reserved", "إنشاء محجوز"),
      ready: t("Invoice recorded", "الفاتورة مسجلة"),
      needs_review: t("Needs review", "يتطلب مراجعة"),
      pending: t("Awaiting reconciliation", "بانتظار المطابقة"),
      verified: t(
        "Binding checked — not order-paid",
        "تم فحص الربط — ليس تأكيد دفع الطلب",
      ),
    })[value] || t("Unknown — review required", "غير معروف — يتطلب مراجعة");
  const status = (value: string) =>
    ({
      waiting: t("Waiting", "بانتظار الدفع"),
      confirming: t("Confirming", "قيد التأكيد"),
      confirmed: t("Confirmed", "مؤكد"),
      sending: t("Sending", "قيد الإرسال"),
      partially_paid: t("Partially paid", "مدفوع جزئيًا"),
      finished: t("Finished", "مكتمل لدى المزود"),
      failed: t("Failed", "فشل"),
      refunded: t("Refunded", "مسترد"),
      expired: t("Expired", "منتهي"),
    })[value] || t("Unknown", "غير معروف");
  const code = (value: string | null) =>
    ({
      fetching: t("Provider check in progress", "فحص المزود جارٍ"),
      binding_verified: t(
        "Invoice/payment binding matched",
        "تمت مطابقة ربط الفاتورة والدفع",
      ),
      retry_limit: t("Retry limit reached", "تم بلوغ حد المحاولات"),
      account_mismatch: t(
        "Account configuration mismatch",
        "عدم تطابق إعداد الحساب",
      ),
      binding_mismatch: t("Payment binding mismatch", "عدم تطابق ربط الدفع"),
      provider_temporarily_unavailable: t(
        "Provider temporarily unavailable",
        "المزود غير متاح مؤقتًا",
      ),
      reconciliation_failed: t(
        "Reconciliation requires review",
        "المطابقة تتطلب مراجعة",
      ),
    })[value || ""] || t("No diagnostic recorded", "لا يوجد تشخيص مسجل");
  const settlementLabel = (value: string | null) =>
    ({
      pending: t("Settlement pending", "التسوية معلقة"),
      candidate: t(
        "Settlement candidate only — order not completed",
        "مرشح للتسوية فقط — لم يكتمل الطلب",
      ),
      blocked: t("Not eligible for settlement", "غير مؤهل للتسوية"),
      needs_review: t("Settlement needs review", "التسوية تتطلب مراجعة"),
    })[value || ""] || t("Settlement not assessed", "لم تُقيّم التسوية");
  const settlementReason = (value: string | null) =>
    ({
      payment_refunded: t("Provider reports refund", "المزود يبلغ عن استرداد"),
      payment_failed: t("Provider reports failure", "المزود يبلغ عن فشل"),
      payment_expired: t(
        "Provider reports expiry",
        "المزود يبلغ عن انتهاء المهلة",
      ),
      partial_payment: t(
        "Partial payment requires review",
        "الدفعة الجزئية تتطلب مراجعة",
      ),
      awaiting_finished: t(
        "Awaiting provider finished status",
        "بانتظار اكتمال الدفع لدى المزود",
      ),
      unsupported_status: t("Unknown provider status", "حالة مزود غير معروفة"),
      invalid_or_missing_amount: t(
        "Missing or invalid exact amounts",
        "مبالغ دقيقة مفقودة أو غير صالحة",
      ),
      underpayment: t(
        "Received amount below quote",
        "المبلغ المستلم أقل من المبلغ المطلوب",
      ),
      overpayment: t(
        "Overpayment requires review",
        "المبلغ الزائد يتطلب مراجعة",
      ),
      exact_amount_finished: t(
        "Exact amount matches; provider reports finished",
        "المبلغ مطابق تمامًا؛ المزود يبلغ عن الاكتمال",
      ),
    })[value || ""] ||
    t("No settlement decision recorded", "لا يوجد قرار تسوية مسجل");
  const date = (value: string) => {
    const d = new Date(value);
    return Number.isFinite(d.getTime())
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "UTC",
        }).format(d)
      : "—";
  };
  return (
    <MerchantShell locale={locale} active="payments">
      <div className="m-page-heading">
        <div>
          <h1>{t("Payment activity", "نشاط المدفوعات")}</h1>
          <p>
            {t(
              "Read-only integration records · timestamps in UTC",
              "سجلات التكامل للقراءة فقط · الأوقات بتوقيت UTC",
            )}
          </p>
        </div>
        <Link href={`/${locale}/payments`}>
          {t("Payment setup", "إعداد الدفع")}
        </Link>
      </div>
      <section className="m-panel">
        <h2>
          {t("Records are not completed orders", "السجلات ليست طلبات مكتملة")}
        </h2>
        <p>
          {t(
            "This view currently covers NOWPayments development records only. Invoice recorded means creation was saved. Binding checked means a provider response matched the recorded identity and price; it does not authorize, capture, fulfill or complete an order. Crypto remains disabled until deployment acceptance.",
            "تعرض هذه الصفحة حاليًا سجلات تطوير NOWPayments فقط. تسجيل الفاتورة يعني حفظ نتيجة إنشائها. فحص الربط يعني تطابق رد المزود مع الهوية والسعر المسجلين؛ ولا يعني تفويض الدفع أو تحصيله أو تنفيذ الطلب أو إكماله. يظل الدفع المشفر معطلًا حتى قبول النشر.",
          )}
        </p>
      </section>
      {query.notice && (
        <p role="status">
          {query.notice === "recovered"
            ? t(
                "Invoice identity recovered. No order was marked paid. Reload before any further action.",
                "تم استرداد هوية الفاتورة. لم يُؤكد دفع أي طلب. أعد التحميل قبل أي إجراء آخر.",
              )
            : t(
                "Recovery was not completed. Reload and verify the payment ID, invoice reference, minimum ten-minute age and deployment configuration. Do not create a replacement invoice.",
                "لم يكتمل الاسترداد. أعد التحميل وتحقق من معرف الدفع ومرجع الفاتورة ومرور عشر دقائق على الأقل وإعدادات النشر. لا تنشئ فاتورة بديلة.",
              )}
        </p>
      )}
      {!data ? (
        <p role="alert">
          {t(
            "Activity unavailable. The agency must apply the pending payment-ledger migrations and check backend availability. This is not an empty activity result.",
            "النشاط غير متاح. يجب على الوكالة تطبيق ترحيلات سجل الدفع المعلقة وفحص اتصال الخادم. هذه ليست نتيجة نشاط فارغة.",
          )}
        </p>
      ) : (
        <>
          {(data.notifications_truncated || data.observations_truncated) && (
            <p role="status">
              {t(
                "Only the latest 100 notifications and 100 observations for this page are shown; this is not a full audit export.",
                "تُعرض أحدث 100 إشعار و100 ملاحظة لهذه الصفحة فقط؛ وليست هذه نسخة تدقيق كاملة.",
              )}
            </p>
          )}
          {!data.attempts.length && (
            <section className="m-panel">
              <p>
                {t(
                  "No invoice attempts on this page. No demo payment records are inserted.",
                  "لا توجد محاولات فواتير في هذه الصفحة. لا تُضاف سجلات دفع تجريبية.",
                )}
              </p>
            </section>
          )}
          {data.attempts.map((attempt) => (
            <section className="m-panel" key={attempt.id}>
              <h2 dir="ltr">NOWPayments</h2>
              <p>
                <strong>{state(attempt.state)}</strong>
                {" · "}
                {date(attempt.created_at)}
              </p>
              <p>
                {t("Reference", "المرجع")}:{" "}
                <code dir="ltr" style={{ overflowWrap: "anywhere" }}>
                  {attempt.reference}
                </code>
              </p>
              <p>
                {t(
                  "Price in fiat minor units",
                  "السعر بأصغر وحدة للعملة التقليدية",
                )}
                :{" "}
                <bdi>
                  {attempt.amount_minor} {attempt.currency.toUpperCase()}
                </bdi>
                {" · "}
                {t(
                  "Requested asset/network ticker",
                  "رمز العملة والشبكة المطلوب",
                )}
                : <bdi>{attempt.pay_currency}</bdi>
              </p>
              {attempt.recovered_at && (
                <p>
                  {t(
                    "Invoice identity recovered at",
                    "تم استرداد هوية الفاتورة في",
                  )}
                  : {date(attempt.recovered_at)}
                </p>
              )}
              {(["creating", "needs_review"].includes(attempt.state) ||
                (data.merchant_recovery && attempt.state === "ready")) && (
                <details>
                  <summary>
                    {t(
                      "Recover an existing provider invoice",
                      "استرداد فاتورة موجودة لدى المزود",
                    )}
                  </summary>
                  <p>
                    {t(
                      "For an uncertain creation, wait ten minutes after the last update. For a missed callback, locate the existing payment in your own NOWPayments dashboard. Check its order reference. This verifies the payment server-side; it does not create a replacement, refund money or mark an order paid. Uncertain native sessions still require operator reconciliation.",
                      "لإنشاء غير مؤكد فقط: انتظر عشر دقائق بعد آخر تحديث، وابحث عن الدفعة في لوحة NOWPayments الخاصة بك وتحقق من مرجع طلبها. يتحقق هذا الإجراء من الدفعة على الخادم؛ ولا ينشئ فاتورة بديلة أو يعيد أموالًا أو يؤكد دفع طلب.",
                    )}
                  </p>
                  {!data.recovery_available ? (
                    <p>
                      {t(
                        "Recovery is disabled until the agency configures and verifies the deployment integration.",
                        "الاسترداد معطل حتى تضبط الوكالة تكامل النشر وتتحقق منه.",
                      )}
                    </p>
                  ) : (
                    <form action={recoverPaymentInvoice}>
                      {data.merchant_recovery && (
                        <>
                          <input
                            type="hidden"
                            name="merchant_recovery"
                            value="yes"
                          />
                          <label>
                            {t("Staff password", "كلمة مرور الموظف")}
                            <input
                              name="password"
                              type="password"
                              autoComplete="current-password"
                              required
                              maxLength={128}
                            />
                          </label>
                          <label>
                            {t(
                              "MFA code if enabled",
                              "رمز المصادقة إن كانت مفعلة",
                            )}
                            <input
                              name="mfa_code"
                              type="password"
                              autoComplete="one-time-code"
                              pattern="[0-9]{6,8}"
                              maxLength={8}
                            />
                          </label>
                        </>
                      )}
                      <input type="hidden" name="locale" value={locale} />
                      <input
                        type="hidden"
                        name="attempt_id"
                        value={attempt.id}
                      />
                      <input
                        type="hidden"
                        name="revision"
                        value={attempt.revision}
                      />
                      <label>
                        {t(
                          "NOWPayments payment ID (not invoice ID)",
                          "معرف دفعة NOWPayments (وليس معرف الفاتورة)",
                        )}
                        <input
                          name="payment_id"
                          type="text"
                          inputMode="numeric"
                          pattern="[1-9][0-9]{0,39}"
                          maxLength={40}
                          required
                          dir="ltr"
                        />
                      </label>
                      <label className="m-check">
                        <input type="checkbox" name="confirm" required />
                        {t(
                          "I checked the provider reference and confirm recovery of this existing invoice only.",
                          "تحققت من مرجع المزود وأؤكد استرداد هذه الفاتورة الموجودة فقط.",
                        )}
                      </label>
                      <MerchantSubmit>
                        {t(
                          "Verify and recover invoice",
                          "التحقق من الفاتورة واستردادها",
                        )}
                      </MerchantSubmit>
                    </form>
                  )}
                </details>
              )}
              {!data.notifications.some((n) => n.attempt_id === attempt.id) ? (
                <p>
                  {t(
                    "No notifications in this page's bounded result. This does not establish that payment was not sent.",
                    "لا توجد إشعارات ضمن النتيجة المحدودة لهذه الصفحة. لا يثبت ذلك عدم إرسال دفعة.",
                  )}
                </p>
              ) : (
                <div
                  className="m-table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label={t(
                    "Invoice notification activity",
                    "نشاط إشعارات الفاتورة",
                  )}
                >
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">{t("Received", "وقت الاستلام")}</th>
                        <th scope="col">{t("IPN status", "حالة الإشعار")}</th>
                        <th scope="col">{t("Reconciliation", "المطابقة")}</th>
                        <th scope="col">
                          {t("Provider re-fetch", "إعادة الفحص من المزود")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.notifications
                        .filter((n) => n.attempt_id === attempt.id)
                        .map((n) => {
                          const observation = data.observations.find(
                            (o) => o.notification_id === n.id,
                          );
                          return (
                            <tr key={n.id}>
                              <td>{date(n.created_at)}</td>
                              <td>{status(n.payment_status)}</td>
                              <td>
                                {state(n.state)}
                                <br />
                                {code(n.last_code)}
                                <br />
                                {t("Attempts", "المحاولات")}: {n.attempts}
                                {n.next_attempt_at && (
                                  <>
                                    <br />
                                    {t(
                                      "Next eligible check",
                                      "موعد الفحص المتاح التالي",
                                    )}
                                    : {date(n.next_attempt_at)}
                                  </>
                                )}
                              </td>
                              <td>
                                {observation ? (
                                  <>
                                    {status(observation.payment_status)}
                                    <br />
                                    {date(observation.verified_at)}
                                    <br />
                                    <strong>
                                      {settlementLabel(
                                        observation.settlement_decision,
                                      )}
                                    </strong>
                                    <br />
                                    {settlementReason(
                                      observation.settlement_reason,
                                    )}
                                  </>
                                ) : (
                                  t(
                                    "No fetched observation shown",
                                    "لا توجد ملاحظة فحص معروضة",
                                  )
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
          <nav
            className="m-pagination"
            aria-label={t("Payment activity pages", "صفحات نشاط الدفع")}
          >
            {page > 1 && (
              <Link href={`?page=${page - 1}`}>{t("Previous", "السابق")}</Link>
            )}
            {page * 20 < data.count && page < 5001 && (
              <Link href={`?page=${page + 1}`}>{t("Next", "التالي")}</Link>
            )}
          </nav>
        </>
      )}
    </MerchantShell>
  );
}
