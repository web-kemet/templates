import { admin } from "../lib/medusa-admin";
const copy = {
  en: {
    title: "Email delivery monitoring",
    unavailable:
      "Delivery monitoring is unavailable. Ask the operator to check it before resending messages.",
    disabled: "Delivery-event monitoring is not enabled yet.",
    note: "Provider acceptance is not inbox delivery. A delivery event is not proof the recipient read the message. Only the latest 50 events and blocked recipients are shown; events are retained for 90 days.",
    count: "Blocked recipients",
    empty: "No records received yet.",
    blocked:
      "Sending is stopped for these recipients. Ask the operator to review the provider record. Do not resend or switch providers to bypass a block.",
    events: "Recent delivery events",
    states: [
      "Delivered",
      "Permanent bounce",
      "Temporary bounce",
      "Blocked",
      "Spam complaint",
      "Unsubscribed",
      "Invalid address",
      "Deferred",
      "Delivery error",
      "Submitted",
    ],
  },
  ar: {
    title: "مراقبة تسليم البريد",
    unavailable:
      "مراقبة التسليم غير متاحة. اطلب من المشغّل فحصها قبل إعادة الإرسال.",
    disabled: "مراقبة أحداث التسليم غير مفعّلة بعد.",
    note: "قبول المزوّد لا يعني وصول الرسالة. حدث التسليم لا يثبت قراءة المستلم. تُعرض أحدث ٥٠ واقعة ومستلمًا محظورًا؛ تُحفظ الأحداث لمدة ٩٠ يومًا.",
    count: "المستلمون المحظورون",
    empty: "لم تُستلم سجلات بعد.",
    blocked:
      "توقف الإرسال لهؤلاء المستلمين. اطلب مراجعة سجل المزوّد من المشغّل. لا تُعد الإرسال ولا تبدّل المزوّد لتجاوز الحظر.",
    events: "أحداث التسليم الأخيرة",
    states: [
      "تم التسليم",
      "ارتداد دائم",
      "ارتداد مؤقت",
      "محظور",
      "شكوى بريد مزعج",
      "إلغاء الاشتراك",
      "عنوان غير صالح",
      "مؤجل",
      "خطأ تسليم",
      "تم التقديم",
    ],
  },
  tr: {
    title: "E-posta teslimat izleme",
    unavailable:
      "Teslimat izleme kullanılamıyor. Yeniden göndermeden önce operatörden kontrol etmesini isteyin.",
    disabled: "Teslimat olayı izleme henüz etkin değil.",
    note: "Sağlayıcının kabulü gelen kutusuna teslim değildir. Teslimat olayı, iletinin okunduğunu kanıtlamaz. Son 50 olay ve engellenen alıcı gösterilir; olaylar 90 gün saklanır.",
    count: "Engellenen alıcılar",
    empty: "Henüz kayıt alınmadı.",
    blocked:
      "Bu alıcılara gönderim durduruldu. Operatörden sağlayıcı kaydını incelemesini isteyin. Engeli aşmak için yeniden göndermeyin veya sağlayıcı değiştirmeyin.",
    events: "Son teslimat olayları",
    states: [
      "Teslim edildi",
      "Kalıcı geri dönüş",
      "Geçici geri dönüş",
      "Engellendi",
      "Spam şikayeti",
      "Abonelikten çıktı",
      "Geçersiz adres",
      "Ertelendi",
      "Teslimat hatası",
      "Gönderildi",
    ],
  },
};
const kinds = [
  "delivered",
  "hard_bounce",
  "soft_bounce",
  "blocked",
  "spam",
  "unsubscribed",
  "invalid_email",
  "deferred",
  "error",
  "request",
];
type Row = { id?: string; email: string; kind: string; occurred_at: string };
export async function EmailDeliveryMonitor({
  locale,
}: {
  locale: "en" | "ar" | "tr";
}) {
  const t = copy[locale];
  let data:
    | {
        enabled: boolean;
        suppressed_count: number;
        events: Row[];
        suppressions: Row[];
      }
    | undefined;
  try {
    data = await admin("/email-monitoring");
  } catch {}
  const list = (rows: Row[]) =>
    rows.length ? (
      <ul>
        {rows.map((r, i) => (
          <li key={r.id || i}>
            <bdi>{r.email}</bdi>
            {" — "}
            {t.states[kinds.indexOf(r.kind)] || "—"}
            {" · "}
            <time dateTime={r.occurred_at}>
              {new Date(r.occurred_at).toLocaleString(locale, {
                timeZone: "UTC",
              })}{" "}
              UTC
            </time>
          </li>
        ))}
      </ul>
    ) : (
      <p>{t.empty}</p>
    );
  return (
    <section className="m-panel m-content">
      <h2>{t.title}</h2>
      {!data ? (
        <p role="status">{t.unavailable}</p>
      ) : !data.enabled ? (
        <p>{t.disabled}</p>
      ) : (
        <>
          <p>{t.note}</p>
          <h3>
            {t.count}: {data.suppressed_count}
          </h3>
          <p>{t.blocked}</p>
          {list(data.suppressions)}
          <h3>{t.events}</h3>
          {list(data.events)}
        </>
      )}
    </section>
  );
}
