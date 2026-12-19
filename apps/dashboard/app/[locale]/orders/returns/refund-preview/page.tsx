import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../../components/merchant-shell";
export const dynamic = "force-dynamic";
export const metadata = { referrer: "same-origin" as const };
const text = {
  en: {
    title: "Partial refund preview",
    notice:
      "Calculation only. No refund is issued and no balance is reserved. Taxed or discounted orders are not supported yet. Shipping is excluded.",
    amount: "Calculated original-currency amount",
    remaining: "Hypothetical remaining captured balance",
    unavailable:
      "Preview unavailable. Reload the return or review its original payment and allocations.",
    back: "Back to returns",
  },
  tr: {
    title: "Kısmi para iadesi önizlemesi",
    notice:
      "Yalnızca hesaplama. Para iadesi yapılmaz ve bakiye ayrılmaz. Vergili veya indirimli siparişler henüz desteklenmiyor. Kargo dahil değildir.",
    amount: "İlk para biriminde hesaplanan tutar",
    remaining: "İşlem yapılsaydı kalan tahsil edilmiş bakiye",
    unavailable:
      "Önizleme kullanılamıyor. İadeyi yenileyin veya ilk ödemeyi ve dağılımları inceleyin.",
    back: "İadelere dön",
  },
  ar: {
    title: "معاينة الاسترداد الجزئي",
    notice:
      "حساب فقط. لا يُنفّذ استرداد مالي ولا يُحجز رصيد. الطلبات ذات الضرائب أو الخصومات غير مدعومة بعد. الشحن مستثنى.",
    amount: "المبلغ المحسوب بالعملة الأصلية",
    remaining: "الرصيد المقبوض المتبقي افتراضيًا",
    unavailable:
      "المعاينة غير متاحة. أعد تحميل الإرجاع أو راجع الدفعة الأصلية وتوزيع المبالغ.",
    back: "العودة إلى المرتجعات",
  },
};
type Preview = {
  amount: string;
  currency: string;
  remaining_minor: string;
  execution_enabled: false;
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
  searchParams: Promise<{ order_id?: string; inspection_id?: string }>;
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
        `/merchant-returns/${q.order_id}/refund-preview?inspection_id=${q.inspection_id}`,
      );
      if (p.execution_enabled === false && /^[a-z]{3}$/.test(p.currency))
        preview = p;
    } catch {}
  return (
    <MerchantShell locale={locale} active="orders">
      <h1>{t.title}</h1>
      <p role="note">{t.notice}</p>
      {preview ? (
        <dl>
          <dt>{t.amount}</dt>
          <dd data-refund-preview-amount>
            {preview.amount} {preview.currency.toUpperCase()}
          </dd>
          <dt>{t.remaining}</dt>
          <dd>
            {major(preview.remaining_minor)} {preview.currency.toUpperCase()}
          </dd>
        </dl>
      ) : (
        <p role="status">{t.unavailable}</p>
      )}
      <a href={`/${locale}/orders/returns`}>{t.back}</a>
    </MerchantShell>
  );
}
