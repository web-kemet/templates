"use client";
import { useEffect, useRef, useState } from "react";
export function OrderOutcomeNotice({
  locale,
  confirmed,
  children,
  href,
}: {
  locale: "en" | "ar" | "tr";
  confirmed: boolean;
  children: React.ReactNode;
  href: string;
}) {
  const notice = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    setEditing(false);
    notice.current?.focus();
    if (!confirmed) return;
    const changed = (event: Event) => {
      if (
        event.target instanceof Element &&
        event.target.closest("form[data-order-mutation]")
      )
        setEditing(true);
    };
    document.addEventListener("input", changed);
    document.addEventListener("change", changed);
    return () => {
      document.removeEventListener("input", changed);
      document.removeEventListener("change", changed);
    };
  }, [confirmed, children]);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  if (confirmed && editing) return null;
  return (
    <div
      ref={notice}
      tabIndex={-1}
      role={confirmed ? "status" : "alert"}
      data-order-outcome={confirmed ? "confirmed" : "check-history"}
    >
      <p>{children}</p>
      {!confirmed && (
        <>
          <p>
            {t(
              "The outcome is not confirmed. The change may already have been recorded. Check current order, shipment, return and refund history before taking another action. Do not resubmit an uncertain refund; use its status check only. Password and confirmation must be entered again; quantities and choices must be reviewed against the current record.",
              "النتيجة غير مؤكدة؛ ربما سُجّل التغيير بالفعل. راجع سجل الطلب والشحن والإرجاع والاسترداد الحالي قبل أي إجراء آخر. لا تُعد إرسال استرداد غير مؤكد؛ استخدم فحص حالته فقط. يجب إدخال كلمة المرور والتأكيد مجددًا ومراجعة الكميات والاختيارات وفق السجل الحالي.",
              "Sonuç doğrulanmadı; değişiklik zaten kaydedilmiş olabilir. Başka işlem yapmadan önce güncel sipariş, gönderi, iade ve para iadesi geçmişini kontrol edin. Sonucu belirsiz para iadesini tekrar göndermeyin; yalnızca durum kontrolünü kullanın. Parola ve onay yeniden girilmeli; miktarlar ve seçimler güncel kayda göre gözden geçirilmelidir.",
            )}
          </p>
          <a className="m-button" href={href}>
            {t(
              "Reload current history",
              "إعادة تحميل السجل الحالي",
              "Güncel geçmişi yenile",
            )}
          </a>
        </>
      )}
    </div>
  );
}
