import {
  physicalReturnItems,
  orderFormText,
} from "../../../../lib/order-form-values";
import { OrderOutcomeNotice } from "../../../../components/order-outcome-notice";
import { MerchantResourceRecovery } from "../../../../components/merchant-resource-recovery";
import { OrderMutationForm } from "../../../../components/order-mutation-form";
import { OwnerConfirmationNotice } from "../../../../components/owner-confirmation-notice";
import { notFound, redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { isLocale } from "@bubbles/locale/merchant";
import { message } from "@bubbles/locale/merchant-messages";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../components/merchant-shell";
import { MerchantSubmit } from "../../../../components/merchant-submit";
export const dynamic = "force-dynamic";
export const metadata = { referrer: "same-origin" as const };
const labels = {
  en: {
    preview: "Partial refund preview (no execution)",
    restock: "Restock inspected units at original point",
    restocked: "Restocked",
    refundPending:
      "Refund reserved or outcome uncertain. Do not resubmit; inspect history and reconcile using the original provider only.",
    refunded: "Partial refund recorded",
    reconcile: "Check original provider and recover accounting only",
    title: "Physical returns",
    notice:
      "Record requests, decisions and receipt inspection only. These records do not refund or restock inventory. Use the separate confirmed restock action after inspection.",
    request: "Request return",
    approve: "Approve",
    reject: "Reject",
    inspect: "Record received inspection",
    quantity: "Return quantity",
    restockable: "Restockable units",
    damaged: "Damaged units",
    confirm: "Confirm physical return record; no money or stock changes",
    reload: "Reload and check history before retrying.",
    saved: "Return record saved.",
    unavailable: "Returns unavailable",
    requestState: "Requested",
    approveState: "Approved",
    rejectState: "Rejected",
    inspectState: "Inspected",
  },
  tr: {
    preview: "Kısmi para iadesi önizlemesi (işlem yapılmaz)",
    restock: "Kontrol edilen birimleri ilk gönderim noktasında stokla",
    restocked: "Stoklandı",
    refundPending:
      "İade bakiyesi ayrıldı veya sonuç belirsiz. Yeniden göndermeyin; geçmişi kontrol edip yalnızca ilk sağlayıcı üzerinden uzlaştırın.",
    refunded: "Kısmi para iadesi kaydedildi",
    reconcile: "Yalnızca ilk sağlayıcıyı kontrol et ve muhasebeyi kurtar",
    title: "Fiziksel iadeler",
    notice:
      "Yalnızca talep, karar ve teslim alma kontrolünü kaydeder. Bu kayıtlar para iadesi yapmaz veya stoku artırmaz. Kontrolden sonra ayrı stoklama işlemini onaylayın.",
    request: "İade talebi oluştur",
    approve: "Onayla",
    reject: "Reddet",
    inspect: "Teslim alma kontrolünü kaydet",
    quantity: "İade adedi",
    restockable: "Yeniden stoklanabilir adet",
    damaged: "Hasarlı adet",
    confirm: "Fiziksel iade kaydını onaylıyorum; para veya stok değişmez",
    reload: "Tekrar denemeden önce yenileyin ve geçmişi kontrol edin.",
    saved: "İade kaydı kaydedildi.",
    unavailable: "İadeler kullanılamıyor",
    requestState: "Talep edildi",
    approveState: "Onaylandı",
    rejectState: "Reddedildi",
    inspectState: "Kontrol edildi",
  },
  ar: {
    preview: "معاينة الاسترداد الجزئي (دون تنفيذ)",
    restock: "إعادة تخزين الوحدات المفحوصة في نقطة الشحن الأصلية",
    restocked: "تمت إعادة التخزين",
    refundPending:
      "المبلغ محجوز أو النتيجة غير مؤكدة. لا تُعد الإرسال؛ راجع السجل وطابق عبر المزود الأصلي فقط.",
    refunded: "تم تسجيل الاسترداد الجزئي",
    reconcile: "فحص المزود الأصلي واستعادة المحاسبة فقط",
    title: "المرتجعات الفعلية",
    notice:
      "تسجيل الطلب والقرار وفحص الاستلام فقط. هذه السجلات لا تُنفّذ استردادًا ماليًا أو زيادة في المخزون. أكّد إجراء إعادة التخزين المنفصل بعد الفحص.",
    request: "طلب إرجاع",
    approve: "موافقة",
    reject: "رفض",
    inspect: "تسجيل فحص الاستلام",
    quantity: "كمية الإرجاع",
    restockable: "وحدات قابلة لإعادة التخزين",
    damaged: "وحدات تالفة",
    confirm: "تأكيد سجل الإرجاع الفعلي دون تغيير المال أو المخزون",
    reload: "أعد التحميل وتحقق من السجل قبل المحاولة مجددًا.",
    saved: "تم حفظ سجل الإرجاع.",
    unavailable: "المرتجعات غير متاحة",
    requestState: "مطلوب",
    approveState: "مقبول",
    rejectState: "مرفوض",
    inspectState: "تم الفحص",
  },
};
type Item = {
  line_item_id: string;
  quantity: number;
  restockable?: number;
  damaged?: number;
};
type Event = {
  id: string;
  request_id: string;
  action: string;
  items: Item[];
  created_at: string;
};
type Order = {
  id: string;
  display_id: number;
  revision: string;
  lines: { line_item_id: string; title: string; shipped_quantity: number }[];
  events: Event[];
  partial_refunds?: {
    id: string;
    inspection_id: string;
    amount: string;
    currency?: string;
    state: string;
  }[];
  customer_requests?: {
    id: string;
    line_item_id: string;
    quantity: number;
    created_at: string;
  }[];
  restocks: { id: string; inspection_id: string; created_at: string }[];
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
  const t = labels[locale];
  let data: { orders: Order[]; restock_execution_enabled: boolean } | undefined;
  try {
    data = await admin("/merchant-returns");
  } catch {}
  const { result } = await searchParams;
  async function submit(form: FormData) {
    "use server";
    await requireMerchant(locale);
    let ok = false;
    try {
      const id = orderFormText(form, "order_id", 106);
      if (!/^order_[A-Za-z0-9]+$/.test(id)) throw Error();
      const { action, items } = physicalReturnItems(form);
      await admin(`/merchant-returns/${id}`, {
        action,
        items,
        request_id: form.get("request_id"),
        revision: form.get("revision"),
        command_id: form.get("command_id"),
        confirmation: form.get("confirmation"),
        password: form.get("password"),
        mfa_code: form.get("mfa_code") || "",
      });
      ok = true;
    } catch {}
    redirect(`/${locale}/orders/returns?result=${ok ? "saved" : "reload"}`);
  }
  async function restock(form: FormData) {
    "use server";
    await requireMerchant(locale);
    let ok = false;
    try {
      const id = orderFormText(form, "order_id", 106);
      if (!/^order_[A-Za-z0-9]+$/.test(id)) throw Error();
      await admin(`/merchant-returns/${id}/restock`, {
        inspection_id: form.get("inspection_id"),
        revision: form.get("revision"),
        command_id: form.get("command_id"),
        confirmation: form.get("confirmation"),
        password: form.get("password"),
        mfa_code: form.get("mfa_code") || "",
      });
      ok = true;
    } catch {}
    redirect(`/${locale}/orders/returns?result=${ok ? "restocked" : "reload"}`);
  }
  async function reconcile(form: FormData) {
    "use server";
    await requireMerchant(locale);
    let result = "refund_status";
    try {
      const id = String(form.get("refund_id"));
      if (!/^mpfr_[a-f0-9]{64}$/.test(id)) throw Error();
      const r = await admin<{ state: string }>(
        `/merchant-partial-refunds/${id}/reconcile`,
        {
          password: form.get("password"),
          mfa_code: form.get("mfa_code") || "",
          confirmation: form.get("confirmation"),
        },
      );
      if (r.state === "refunded") result = "refund_finished";
    } catch {}
    redirect(`/${locale}/orders/returns?result=${result}`);
  }
  const identity = (o: Order, request: string, items: Item[]) => (
    <>
      <input type="hidden" name="order_id" value={o.id} />
      <input type="hidden" name="revision" value={o.revision} />
      <input
        type="hidden"
        name="command_id"
        value={randomBytes(16).toString("hex")}
      />
      <input type="hidden" name="request_id" value={request} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <label>
        {message(locale, "returnPassword")}
        <input
          type="password"
          name="password"
          required
          autoComplete="current-password"
          maxLength={128}
        />
      </label>
      <label>
        MFA
        <input
          name="mfa_code"
          inputMode="numeric"
          pattern="[0-9]{6,8}"
          maxLength={8}
          autoComplete="one-time-code"
        />
      </label>
      <label>
        <input
          type="checkbox"
          name="confirmation"
          required
          value="record_physical_return_no_money_or_stock"
        />
        {t.confirm}
      </label>
    </>
  );
  return (
    <MerchantShell locale={locale} active="orders">
      <h1>{t.title}</h1>
      <OwnerConfirmationNotice locale={locale} />
      <p>{t.notice}</p>
      {result && (
        <OrderOutcomeNotice
          key={randomBytes(8).toString("hex")}
          locale={locale}
          confirmed={["refund_finished", "saved", "restocked"].includes(result)}
          href={`/${locale}/orders/returns`}
        >
          {result === "refund_finished"
            ? t.refunded
            : result === "refund_status"
              ? t.refundPending
              : result === "restocked"
                ? t.restocked
                : result === "saved"
                  ? t.saved
                  : t.reload}
        </OrderOutcomeNotice>
      )}
      {!data ? (
        <MerchantResourceRecovery
          locale={locale}
          href={`/${locale}/orders/returns`}
        />
      ) : data.orders.length === 0 ? (
        <p>
          {locale === "ar"
            ? "لا توجد مرتجعات ضمن هذه القائمة."
            : locale === "tr"
              ? "Bu listede iade yok."
              : "No returns in this list."}
        </p>
      ) : (
        data.orders.map((o) => (
          <article key={o.id} className="space-y-4 rounded border p-4">
            <h2>#{o.display_id}</h2>
            {o.customer_requests?.map((r) => (
              <section className="m-panel" key={r.id}>
                <h3>
                  {locale === "tr"
                    ? "Müşteri iade talebi"
                    : locale === "ar"
                      ? "طلب إرجاع من العميل"
                      : "Customer return request"}
                </h3>
                <p>
                  {
                    o.lines.find((l) => l.line_item_id === r.line_item_id)
                      ?.title
                  }{" "}
                  × {r.quantity} · <bdi>{r.created_at}</bdi>
                </p>
                <p>
                  {locale === "tr"
                    ? "İlk olarak fiziksel iade kaydına alın; bu işlem onay, para iadesi veya stoklama yapmaz."
                    : locale === "ar"
                      ? "سجّل الطلب أولاً في سجل المرتجعات؛ لا تُنفّذ هذه الخطوة موافقة أو استرداداً أو تخزيناً."
                      : "First record this in the physical-return workflow; this does not approve, refund or restock."}
                </p>
                <OrderMutationForm
                  locale={locale}
                  action={submit}
                  className="m-action-form"
                >
                  {identity(o, r.id, [])}
                  <input type="hidden" name="action" value="request" />
                  <input
                    type="hidden"
                    name="line_item_id"
                    value={r.line_item_id}
                  />
                  <input type="hidden" name="quantity" value={r.quantity} />
                  <MerchantSubmit>{t.request}</MerchantSubmit>
                </OrderMutationForm>
              </section>
            ))}
            {o.partial_refunds?.map((r) => (
              <section key={r.id}>
                <p role="status">
                  {r.state === "refunded" ? t.refunded : t.refundPending} ·{" "}
                  {r.amount} {r.currency?.toUpperCase()}
                </p>
                {r.state !== "refunded" && (
                  <OrderMutationForm
                    locale={locale}
                    action={reconcile}
                    data-partial-refund-reconcile
                    className="space-y-3"
                  >
                    <input type="hidden" name="refund_id" value={r.id} />
                    <label>
                      {message(locale, "returnPassword")}
                      <input
                        name="password"
                        type="password"
                        required
                        autoComplete="current-password"
                        maxLength={128}
                      />
                    </label>
                    <label>
                      MFA
                      <input
                        name="mfa_code"
                        inputMode="numeric"
                        pattern="[0-9]{6,8}"
                        maxLength={8}
                        autoComplete="one-time-code"
                      />
                    </label>
                    <label>
                      <input
                        name="confirmation"
                        type="checkbox"
                        value="read_original_provider_only"
                        required
                      />
                      {t.reconcile}
                    </label>
                    <MerchantSubmit>{t.reconcile}</MerchantSubmit>
                  </OrderMutationForm>
                )}
              </section>
            ))}
            <OrderMutationForm
              locale={locale}
              action={submit}
              className="space-y-3"
            >
              {identity(o, randomBytes(16).toString("hex"), [])}
              <input type="hidden" name="action" value="request" />
              <select name="line_item_id" aria-label={t.request}>
                {o.lines.map((l) => (
                  <option key={l.line_item_id} value={l.line_item_id}>
                    {l.title} · {l.shipped_quantity}
                  </option>
                ))}
              </select>
              <label>
                {t.quantity}
                <input
                  name="quantity"
                  type="number"
                  min="1"
                  max="1000000"
                  required
                />
              </label>
              <MerchantSubmit>{t.request}</MerchantSubmit>
            </OrderMutationForm>
            {o.events
              .filter((e) => e.action === "inspect")
              .map((e) => (
                <section key={`restock_${e.id}`}>
                  <a
                    data-partial-refund-preview
                    href={`/${locale}/orders/returns/refund-preview?order_id=${o.id}&inspection_id=${e.id}`}
                  >
                    {t.preview}
                  </a>
                  {o.restocks.some((r) => r.inspection_id === e.id) ? (
                    <p role="status">{t.restocked}</p>
                  ) : data.restock_execution_enabled &&
                    e.items.some((i) => (i.restockable || 0) > 0) ? (
                    <OrderMutationForm
                      locale={locale}
                      action={restock}
                      className="space-y-3"
                      data-return-restock="true"
                    >
                      <input type="hidden" name="order_id" value={o.id} />
                      <input type="hidden" name="inspection_id" value={e.id} />
                      <input type="hidden" name="revision" value={o.revision} />
                      <input
                        type="hidden"
                        name="command_id"
                        value={randomBytes(16).toString("hex")}
                      />
                      <label>
                        {message(locale, "returnPassword")}
                        <input
                          type="password"
                          name="password"
                          required
                          autoComplete="current-password"
                          maxLength={128}
                        />
                      </label>
                      <label>
                        MFA
                        <input
                          name="mfa_code"
                          inputMode="numeric"
                          pattern="[0-9]{6,8}"
                          maxLength={8}
                          autoComplete="one-time-code"
                        />
                      </label>
                      <label>
                        <input
                          name="confirmation"
                          type="checkbox"
                          required
                          value="restock_inspected_restorable_units_original_point"
                        />
                        {t.restock}
                      </label>
                      <MerchantSubmit>{t.restock}</MerchantSubmit>
                    </OrderMutationForm>
                  ) : null}
                </section>
              ))}
            {o.events.map((e) => (
              <section key={e.id}>
                <p>
                  {
                    (
                      {
                        request: t.requestState,
                        approve: t.approveState,
                        reject: t.rejectState,
                        inspect: t.inspectState,
                      } as Record<string, string>
                    )[e.action]
                  }{" "}
                  · {e.created_at}
                </p>
                {e.items.map((i) => (
                  <p key={i.line_item_id}>
                    {o.lines.find((l) => l.line_item_id === i.line_item_id)
                      ?.title || i.line_item_id}{" "}
                    · {i.quantity}
                    {e.action === "inspect" &&
                      ` · ${t.restockable}: ${i.restockable} · ${t.damaged}: ${i.damaged}`}
                  </p>
                ))}
              </section>
            ))}
            {o.events
              .filter(
                (e) =>
                  !o.events.some(
                    (n) =>
                      n.request_id === e.request_id &&
                      o.events.indexOf(n) > o.events.indexOf(e),
                  ) && ["request", "approve"].includes(e.action),
              )
              .map((e) => (
                <OrderMutationForm
                  locale={locale}
                  key={e.id}
                  action={submit}
                  className="space-y-3"
                >
                  {identity(o, e.request_id, e.items)}
                  {e.action === "approve" ? (
                    <>
                      <input type="hidden" name="action" value="inspect" />
                      {e.items.map((i) => (
                        <fieldset key={i.line_item_id}>
                          <legend>
                            {
                              o.lines.find(
                                (l) => l.line_item_id === i.line_item_id,
                              )?.title
                            }{" "}
                            · {i.quantity}
                          </legend>
                          <label>
                            {t.restockable}
                            <input
                              type="number"
                              min="0"
                              max={i.quantity}
                              required
                              name={`restockable_${i.line_item_id}`}
                            />
                          </label>
                          <label>
                            {t.damaged}
                            <input
                              type="number"
                              min="0"
                              max={i.quantity}
                              required
                              name={`damaged_${i.line_item_id}`}
                            />
                          </label>
                        </fieldset>
                      ))}
                      <MerchantSubmit>{t.inspect}</MerchantSubmit>
                    </>
                  ) : (
                    <>
                      <select name="action" aria-label={t.confirm}>
                        <option value="approve">{t.approve}</option>
                        <option value="reject">{t.reject}</option>
                      </select>
                      <MerchantSubmit>{t.confirm}</MerchantSubmit>
                    </>
                  )}
                </OrderMutationForm>
              ))}
          </article>
        ))
      )}
    </MerchantShell>
  );
}
