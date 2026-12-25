import { OrderMutationForm } from "../../../../../components/order-mutation-form";
import { OwnerConfirmationNotice } from "../../../../../components/owner-confirmation-notice";
import { randomBytes } from "node:crypto";
import { MerchantSubmit } from "../../../../../components/merchant-submit";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../../components/merchant-shell";
export const dynamic = "force-dynamic";
export const metadata = { referrer: "same-origin" as const };
const text = {
  en: {
    provider: "Original gateway",
    limit:
      "This adapter allows one refund per payment. If the submission response is lost without a verified receipt, the outcome stays in review; no automatic retry or aggregate-only confirmation.",
    title: "Partial refund preview",
    notice:
      "Calculation only; no refund or reservation. Original discounts and taxes are included when original paid allocations reconcile. Shipping is excluded unless explicitly selected below. Unsupported precision or accounting remains blocked.",
    amount: "Calculated original-currency amount",
    remaining: "Hypothetical remaining captured balance",
    unavailable:
      "Preview unavailable. Reload the return or review its original payment and allocations.",
    back: "Back to returns",
    execute:
      "Refund these inspected units through the original gateway account",
    password: "Password",
    confirm:
      "I confirm this amount, original payment and inspected units. No stock changes. Shipping and delivery changes will be blocked.",
  },
  tr: {
    provider: "İlk ödeme sağlayıcısı",
    limit:
      "Bu bağdaştırıcı ödeme başına tek para iadesine izin verir. Doğrulanmış makbuz olmadan gönderim yanıtı kaybolursa sonuç incelemede kalır; otomatik tekrar veya yalnızca toplam tutara dayalı onay yapılmaz.",
    title: "Kısmi para iadesi önizlemesi",
    notice:
      "Yalnızca hesaplama; iade veya bakiye ayırma yapılmaz. Kesin ödenen tutarla eşleşen ilk indirim ve vergiler dahildir. Kargo yalnızca açıkça seçilirse eklenir. Desteklenmeyen hassasiyet veya muhasebe engellenir.",
    amount: "İlk para biriminde hesaplanan tutar",
    remaining: "İşlem yapılsaydı kalan tahsil edilmiş bakiye",
    unavailable:
      "Önizleme kullanılamıyor. İadeyi yenileyin veya ilk ödemeyi ve dağılımları inceleyin.",
    back: "İadelere dön",
    execute:
      "Kontrol edilen birimler için ilk ödeme sağlayıcısı hesabı üzerinden para iadesi yap",
    password: "Parola",
    confirm:
      "Bu tutarı, ilk ödemeyi ve kontrol edilen birimleri onaylıyorum. Stok değişmez. Gönderim ve teslimat değişiklikleri engellenir.",
  },
  ar: {
    provider: "بوابة الدفع الأصلية",
    limit:
      "يسمح هذا المهايئ باسترداد واحد لكل دفعة. إذا فُقد رد الإرسال دون إيصال موثّق تبقى النتيجة قيد المراجعة، دون إعادة محاولة تلقائية أو تأكيد اعتمادًا على المجموع فقط.",
    title: "معاينة الاسترداد الجزئي",
    notice:
      "حساب فقط دون استرداد أو حجز رصيد. تشمل الخصومات والضرائب الأصلية عند تطابق التوزيع الدقيق مع المدفوع. لا يشمل الشحن إلا عند اختياره صراحةً. تُحظر الدقة أو المحاسبة غير المدعومة.",
    amount: "المبلغ المحسوب بالعملة الأصلية",
    remaining: "الرصيد المقبوض المتبقي افتراضيًا",
    unavailable:
      "المعاينة غير متاحة. أعد تحميل الإرجاع أو راجع الدفعة الأصلية وتوزيع المبالغ.",
    back: "العودة إلى المرتجعات",
    execute: "استرداد الوحدات المفحوصة عبر حساب بوابة الدفع الأصلي",
    password: "كلمة المرور",
    confirm:
      "أؤكد المبلغ والدفعة الأصلية والوحدات المفحوصة. لا يتغير المخزون وتُحظر تغييرات الشحن والتسليم.",
  },
};
type Preview = {
  amount: string;
  shipping_refund_minor: string;
  refund_shipping: boolean;
  rounding_adjusted?: boolean;
  currency: string;
  remaining_minor: string;
  execution_enabled: false;
  provider_id?: string;
  refund_command_limit?: number;
  execution_available?: boolean;
  refund_revision?: string;
  items: { line_item_id: string; quantity: number; amount_minor: string }[];
};
function major(minor: string) {
  if (!/^[0-9]{1,16}$/.test(minor)) throw Error();
  const n = BigInt(minor);
  return `${n / 100n}.${String(n % 100n).padStart(2, "0")}`;
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    order_id?: string;
    inspection_id?: string;
    refund_shipping?: string;
  }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const t = text[locale];
  const q = await searchParams;
  let preview: Preview | undefined;
  if (
    typeof q.order_id === "string" &&
    /^order_[A-Za-z0-9]+$/.test(q.order_id) &&
    typeof q.inspection_id === "string" &&
    /^mret_[a-f0-9]{64}$/.test(q.inspection_id)
  )
    try {
      const p = await admin<Preview>(
        `/merchant-returns/${q.order_id}/refund-preview?inspection_id=${q.inspection_id}&refund_shipping=${q.refund_shipping === "true"}`,
      );
      if (p.execution_enabled === false && /^[a-z]{3}$/.test(p.currency))
        preview = p;
    } catch {}
  async function execute(form: FormData) {
    "use server";
    await requireMerchant(locale);
    let result = "refund_status";
    try {
      const id = String(form.get("order_id"));
      if (!/^order_[A-Za-z0-9]+$/.test(id)) throw Error();
      const r = await admin<{ state: string }>(
        `/merchant-returns/${id}/refund`,
        {
          inspection_id: form.get("inspection_id"),
          refund_shipping: form.get("refund_shipping") === "true",
          command_id: form.get("command_id"),
          revision: form.get("revision"),
          password: form.get("password"),
          mfa_code: form.get("mfa_code") || "",
          confirmation: form.get("confirmation"),
        },
      );
      if (r.state === "refunded") result = "refund_finished";
    } catch {}
    redirect(`/${locale}/orders/returns?result=${result}`);
  }
  return (
    <MerchantShell locale={locale} active="orders">
      <h1>{t.title}</h1>
      <OwnerConfirmationNotice locale={locale} />
      <p role="note">{t.notice}</p>
      <form method="get" className="m-panel">
        <input type="hidden" name="order_id" value={q.order_id || ""} />
        <input
          type="hidden"
          name="inspection_id"
          value={q.inspection_id || ""}
        />
        <label>
          <input
            type="checkbox"
            name="refund_shipping"
            value="true"
            defaultChecked={q.refund_shipping === "true"}
          />
          {locale === "ar"
            ? "تضمين كامل رسوم الشحن المدفوعة (مرة واحدة)"
            : locale === "tr"
              ? "Ödenen kargonun tamamını dahil et (bir kez)"
              : "Include all original paid shipping (once only)"}
        </label>
        <button type="submit">
          {locale === "ar"
            ? "إعادة حساب المعاينة"
            : locale === "tr"
              ? "Önizlemeyi yeniden hesapla"
              : "Recalculate preview"}
        </button>
      </form>
      {preview ? (
        <dl>
          <dt>{t.amount}</dt>
          <dd data-refund-preview-amount>
            {preview.amount} {preview.currency.toUpperCase()}
          </dd>
          <dt>
            {locale === "ar"
              ? "الشحن المضمن"
              : locale === "tr"
                ? "Dahil edilen kargo"
                : "Included shipping"}
          </dt>
          <dd data-refund-preview-shipping>
            {major(preview.shipping_refund_minor)}{" "}
            {preview.currency.toUpperCase()}
          </dd>
          <dt>{t.remaining}</dt>
          <dd>
            {major(preview.remaining_minor)} {preview.currency.toUpperCase()}
          </dd>
        </dl>
      ) : (
        <p role="status">{t.unavailable}</p>
      )}
      {preview?.rounding_adjusted && (
        <p role="note" data-refund-rounding>
          {locale === "ar"
            ? "وُزعت كسور أصغر وحدة نقدية على البنود والشحن بطريقة أكبر البواقي. يظل مجموع التوزيع مساويًا للدفعة الأصلية؛ لا يُعاد حسابه لكل طلب استرداد."
            : locale === "tr"
              ? "Kesirli kuruşlar, en büyük kalan yöntemiyle ürünlere ve kargoya dağıtıldı. Dağılım toplamı ilk ödemeyle aynıdır; her iade için yeniden dağıtılmaz."
              : "Fractional cents were apportioned across original items and shipping by largest remainder. Their fixed total equals the original capture; it is not redistributed for each refund."}
        </p>
      )}
      {preview?.provider_id && (
        <p data-partial-refund-provider>
          {t.provider}:{" "}
          {(
            {
              pp_stripe_stripe: "Stripe",
              pp_iyzico_iyzico: "iyzico",
              pp_moyasar_moyasar: "Moyasar",
            } as Record<string, string>
          )[preview.provider_id] || ""}
        </p>
      )}
      {preview?.refund_command_limit === 99 &&
        preview.provider_id === "pp_moyasar_moyasar" && (
          <p role="note" data-moyasar-sequential-limit>
            {locale === "ar"
              ? "يسمح هذا التثبيت بما يصل إلى 99 أمر استرداد؛ يتطلب كل أمر تالٍ إيصالًا دائمًا وقيدًا محاسبيًا مكتملًا للسابق. النتيجة غير المؤكدة تبقى للمراجعة دون إعادة إرسال."
              : locale === "tr"
                ? "Bu kurulum en fazla 99 iade komutuna izin verir; sonraki komut için öncekinin kalıcı makbuzu ve tamamlanmış muhasebe kaydı gerekir. Belirsiz sonuç yeniden gönderilmez, incelemede kalır."
                : "This installation allows up to 99 refund commands; each later command requires the previous durable receipt and completed accounting. An uncertain outcome stays in review, without resubmission."}
          </p>
        )}
      {preview?.refund_command_limit === 1 && (
        <p role="note" data-regional-refund-limit>
          {t.limit}
        </p>
      )}
      {preview?.execution_available && (
        <OrderMutationForm
          locale={locale}
          action={execute}
          className="space-y-3"
          data-partial-refund-execute
        >
          <input
            type="hidden"
            name="refund_shipping"
            value={String(preview.refund_shipping)}
          />
          <input type="hidden" name="order_id" value={q.order_id} />
          <input type="hidden" name="inspection_id" value={q.inspection_id} />
          <input
            type="hidden"
            name="revision"
            value={preview.refund_revision}
          />
          <input
            type="hidden"
            name="command_id"
            value={randomBytes(16).toString("hex")}
          />
          <label>
            {t.password}
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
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
              value="refund_inspected_units_original_account"
            />
            {t.confirm}
          </label>
          <MerchantSubmit>{t.execute}</MerchantSubmit>
        </OrderMutationForm>
      )}
      <a href={`/${locale}/orders/returns`}>{t.back}</a>
    </MerchantShell>
  );
}
