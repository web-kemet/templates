"use client";
import { useActionState, useEffect, useRef } from "react";
import { changeCustomerEmail } from "../lib/customer-email-settings-actions";
import type { EmailSettings } from "../lib/customer-email-settings-state";
export function MerchantCustomerEmail({
  locale,
  initial,
}: {
  locale: "en" | "ar" | "tr";
  initial: EmailSettings;
}) {
  const [state, action, pending] = useActionState(changeCustomerEmail, {
    settings: initial,
    attempt: 0,
  });
  const noticeRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.notice) noticeRef.current?.focus();
  }, [state.attempt, state.notice]);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  const labels = {
    unconfigured: t("Not configured", "غير مهيأ", "Yapılandırılmadı"),
    configured: t(
      "Saved, not active",
      "محفوظ، غير مفعّل",
      "Kaydedildi, etkin değil",
    ),
    checked: t(
      "Sender checked, not active",
      "تم فحص المرسل، غير مفعّل",
      "Gönderici kontrol edildi, etkin değil",
    ),
    active: t("Active", "مفعّل", "Etkin"),
    disabled: t("Disabled", "معطّل", "Devre dışı"),
  };
  const notices = {
    saved: t(
      "Saved. Check your sender before activation.",
      "تم الحفظ. افحص المرسل قبل التفعيل.",
      "Kaydedildi. Etkinleştirmeden önce göndericiyi kontrol edin.",
    ),
    checked: t(
      "The provider lists this sender as verified. This does not prove send permission or inbox delivery.",
      "يعرض المزود هذا المرسل على أنه موثّق. هذا لا يثبت صلاحية الإرسال أو وصول الرسائل.",
      "Sağlayıcı bu göndericiyi doğrulanmış olarak listeliyor. Bu, gönderim iznini veya gelen kutusuna teslimatı kanıtlamaz.",
    ),
    activated: t(
      "Customer verification and password-reset email is active.",
      "تم تفعيل بريد التحقق من العملاء وإعادة تعيين كلمات المرور.",
      "Müşteri doğrulama ve parola sıfırlama e-postası etkin.",
    ),
    disabled: t(
      "Disabled. The saved credential was removed. Existing backup retention still applies.",
      "تم التعطيل وحذف بيانات الاعتماد المحفوظة. تظل سياسة الاحتفاظ بالنسخ الاحتياطية سارية.",
      "Devre dışı bırakıldı. Kayıtlı kimlik bilgisi silindi. Mevcut yedek saklama politikası geçerlidir.",
    ),
    error: t(
      "The result could not be confirmed. Reload to read the saved status before doing anything again. Do not automatically repeat activation or credential changes.",
      "تعذر تأكيد النتيجة. أعد التحميل لقراءة الحالة المحفوظة قبل أي محاولة أخرى. لا تكرر التفعيل أو تغيير بيانات الاعتماد تلقائياً.",
      "Sonuç doğrulanamadı. Tekrar işlem yapmadan önce kayıtlı durumu okumak için yeniden yükleyin. Etkinleştirmeyi veya kimlik bilgisi değişikliklerini otomatik olarak tekrarlamayın.",
    ),
  };
  return (
    <section className="m-panel">
      <p>
        {t(
          "Use Brevo or SendGrid for customer email verification and password resets. Merchant sign-in and order emails keep their existing settings.",
          "استخدم Brevo أو SendGrid للتحقق من بريد العملاء وإعادة تعيين كلمات المرور. يحتفظ تسجيل دخول التاجر ورسائل الطلبات بإعداداتها الحالية.",
          "Müşteri e-posta doğrulaması ve parola sıfırlama için Brevo veya SendGrid kullanın. Satıcı oturum açma ve sipariş e-postaları mevcut ayarlarını korur.",
        )}
      </p>
      <p>
        {t(
          "Verify your sender/domain with the provider first. The key needs sender-read and transactional-send permissions. Saving a replacement pauses customer email until checked and activated. Existing queued links may become invalid if the sender changes; customers can request fresh links.",
          "وثّق المرسل أو النطاق لدى المزود أولاً. يحتاج المفتاح إلى صلاحيات قراءة المرسلين وإرسال رسائل المعاملات. يؤدي حفظ بديل إلى إيقاف بريد العملاء حتى الفحص والتفعيل. قد تصبح الروابط المنتظرة غير صالحة عند تغيير المرسل؛ يمكن للعملاء طلب روابط جديدة.",
          "Önce sağlayıcıda göndericinizi/alan adınızı doğrulayın. Anahtarın gönderici okuma ve işlem e-postası gönderme izinleri olmalıdır. Yeni bilgiler kaydedildiğinde müşteri e-postası kontrol edilip etkinleştirilene kadar durur. Gönderici değişirse kuyruktaki bağlantılar geçersiz olabilir; müşteriler yeni bağlantı isteyebilir.",
        )}
      </p>
      <p>
        <strong>
          {t("Status", "الحالة", "Durum")}: {labels[state.settings.state]}
        </strong>
        {state.settings.sender
          ? ` — ${state.settings.provider} · ${state.settings.sender}`
          : ""}
      </p>
      {state.notice ? (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role={state.notice === "error" ? "alert" : "status"}
        >
          {notices[state.notice]}
        </p>
      ) : null}
      <p>
        <a href={`/${locale}/settings/email`}>
          {t(
            "Reload saved status",
            "إعادة تحميل الحالة المحفوظة",
            "Kayıtlı durumu yeniden yükle",
          )}
        </a>
      </p>
      <form action={action} aria-busy={pending}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="revision" value={state.settings.revision} />
        <fieldset
          key={state.attempt}
          disabled={pending || state.notice === "error"}
          style={{ minWidth: 0 }}
        >
          <legend>
            {t(
              "Customer email connection",
              "اتصال بريد العملاء",
              "Müşteri e-posta bağlantısı",
            )}
          </legend>
          <label>
            {t("Provider", "المزود", "Sağlayıcı")}
            <select
              name="provider"
              defaultValue={state.settings.provider ?? "brevo"}
            >
              <option value="brevo">Brevo</option>
              <option value="sendgrid">SendGrid</option>
            </select>
          </label>
          <label>
            {t(
              "Verified sender email",
              "بريد المرسل الموثّق",
              "Doğrulanmış gönderici e-postası",
            )}
            <input
              name="sender"
              type="email"
              maxLength={254}
              defaultValue={state.settings.sender}
              autoComplete="off"
            />
          </label>
          <label>
            {t(
              "New API key (only when saving)",
              "مفتاح API جديد (عند الحفظ فقط)",
              "Yeni API anahtarı (yalnızca kaydederken)",
            )}
            <input
              name="api_key"
              type="password"
              maxLength={512}
              autoComplete="new-password"
              spellCheck={false}
            />
          </label>
          <label>
            {t(
              "Your current password",
              "كلمة مرورك الحالية",
              "Mevcut parolanız",
            )}
            <input
              name="password"
              type="password"
              maxLength={128}
              required
              autoComplete="current-password"
            />
          </label>
          <label>
            {t(
              "Authenticator code, if enabled",
              "رمز المصادقة، إن كانت مفعّلة",
              "Etkinse doğrulayıcı kodu",
            )}
            <input
              name="mfa_code"
              inputMode="numeric"
              pattern="[0-9]{6,8}"
              maxLength={8}
              autoComplete="one-time-code"
            />
          </label>
          <label>
            <input name="confirm" type="checkbox" value="yes" required />
            {t(
              "I confirm the selected operation. Activation enables customer security emails. Disable removes the saved key.",
              "أؤكد العملية المختارة. يفعّل التنشيط رسائل أمان العملاء. يحذف التعطيل المفتاح المحفوظ.",
              "Seçilen işlemi onaylıyorum. Etkinleştirme müşteri güvenlik e-postalarını açar. Devre dışı bırakma kayıtlı anahtarı siler.",
            )}
          </label>
          <div
            style={{
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
              marginTop: 16,
            }}
          >
            <button name="operation" value="save" type="submit">
              {t("Save connection", "حفظ الاتصال", "Bağlantıyı kaydet")}
            </button>
            <button
              name="operation"
              value="check"
              type="submit"
              disabled={
                !["configured", "checked"].includes(state.settings.state)
              }
            >
              {t("Check sender", "فحص المرسل", "Göndericiyi kontrol et")}
            </button>
            <button
              name="operation"
              value="activate"
              type="submit"
              disabled={state.settings.state !== "checked"}
            >
              {t(
                "Activate customer email",
                "تفعيل بريد العملاء",
                "Müşteri e-postasını etkinleştir",
              )}
            </button>
            <button
              name="operation"
              value="disable"
              type="submit"
              disabled={["unconfigured", "disabled"].includes(
                state.settings.state,
              )}
            >
              {t(
                "Disable and remove key",
                "تعطيل وحذف المفتاح",
                "Devre dışı bırak ve anahtarı sil",
              )}
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
