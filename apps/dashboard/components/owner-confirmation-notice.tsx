/** Existing shared owner-step-up budget; this notice grants no authority or retries. */
export function OwnerConfirmationNotice({
  locale,
}: {
  locale: "en" | "ar" | "tr";
}) {
  return (
    <p role="note" data-owner-confirmation-limit>
      {locale === "ar"
        ? "تخضع محاولات تأكيد المالك لحد مشترك: خمس محاولات خلال 15 دقيقة، وبفاصل دقيقة على الأقل. انتظر قبل الإجراء التالي. لا تُعد إرسال استرداد ذي نتيجة غير مؤكدة؛ راجع السجل واستخدم المطابقة فقط."
        : locale === "tr"
          ? "Sahip onayı denemeleri ortak bir sınıra tabidir: 15 dakikada en fazla 5 deneme ve denemeler arasında en az 1 dakika. Sonraki işlemden önce bekleyin. Sonucu belirsiz para iadesini yeniden göndermeyin; geçmişi kontrol edip yalnızca uzlaştırmayı kullanın."
          : "Owner confirmation attempts share a limit: at most 5 per 15 minutes, at least 1 minute apart. Wait before the next action. Do not resubmit a refund with an uncertain outcome; check history and use reconciliation only."}
    </p>
  );
}
