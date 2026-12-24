"use client";
import { useActionState, useEffect, useState } from "react";
import { revealMoyasarCode } from "../lib/moyasar-onboarding-action";
const words = {
  en: {
    title: "Moyasar test webhook setup",
    disabled:
      "Webhook setup is not enabled. Ask the operator to configure the test installation.",
    url: "Webhook URL",
    waiting:
      "No verification code received yet. Save the same webhook secret in your Moyasar test settings, then request a code there and refresh this page.",
    received:
      "Code received. Enter your password to view it, then use Verify Webhook in the Moyasar dashboard. This does not enable payments or prove delivery of payment events.",
    expired:
      "The code expired. Request a new code in Moyasar and refresh this page.",
    password: "Your password",
    mfa: "Authenticator code (if enabled)",
    show: "Show verification code",
    pending: "Checking…",
    error:
      "Refresh and try again after checking your password and authenticator code. Confirmation attempts are limited to five per 15 minutes, at least one minute apart.",
    code: "Verification code",
    id: "Webhook ID",
    privacy:
      "Keep this code private. It is hidden here after one minute and expires at the provider within 30 minutes. Never paste it into chat or logs.",
    hidden:
      "Code hidden. Refresh to check its status. Confirm the matching webhook in Moyasar; this page does not claim it is verified.",
  },
  ar: {
    title: "إعداد إشعارات Moyasar التجريبية",
    disabled: "الإعداد غير مفعّل. اطلب من المشغّل إعداد النسخة التجريبية.",
    url: "رابط الإشعارات",
    waiting:
      "لم يصل رمز تحقق بعد. احفظ السر نفسه في إعدادات Moyasar التجريبية، ثم اطلب رمزًا هناك وحدّث الصفحة.",
    received:
      "وصل الرمز. أدخل كلمة المرور لعرضه ثم استخدم تأكيد الإشعارات في لوحة Moyasar. هذا لا يفعّل الدفع ولا يثبت وصول أحداث الدفع.",
    expired: "انتهت صلاحية الرمز. اطلب رمزًا جديدًا في Moyasar وحدّث الصفحة.",
    password: "كلمة المرور",
    mfa: "رمز المصادقة (إن كانت مفعّلة)",
    show: "عرض رمز التحقق",
    pending: "جارٍ التحقق…",
    error:
      "حدّث الصفحة وتحقق من كلمة المرور ورمز المصادقة. يُسمح بخمس محاولات خلال ١٥ دقيقة وبفاصل دقيقة على الأقل.",
    code: "رمز التحقق",
    id: "معرّف الإشعارات",
    privacy:
      "احتفظ بالرمز سريًا. يُخفى هنا بعد دقيقة وتنتهي صلاحيته لدى المزوّد خلال ٣٠ دقيقة. لا تلصقه في المحادثات أو السجلات.",
    hidden:
      "أُخفي الرمز. حدّث الصفحة للتحقق من حالته. أكّد الإشعار المطابق في Moyasar؛ هذه الصفحة لا تؤكد تفعيله.",
  },
  tr: {
    title: "Moyasar test webhook kurulumu",
    disabled:
      "Kurulum etkin değil. Operatörden test kurulumunu yapılandırmasını isteyin.",
    url: "Webhook adresi",
    waiting:
      "Henüz doğrulama kodu alınmadı. Aynı webhook sırrını Moyasar test ayarlarına kaydedin, oradan kod isteyin ve bu sayfayı yenileyin.",
    received:
      "Kod alındı. Görüntülemek için parolanızı girin, ardından Moyasar panelinde Verify Webhook işlemini kullanın. Bu, ödemeleri etkinleştirmez veya ödeme olaylarının teslimini kanıtlamaz.",
    expired:
      "Kodun süresi doldu. Moyasar’dan yeni kod isteyin ve sayfayı yenileyin.",
    password: "Parolanız",
    mfa: "Doğrulayıcı kodu (etkinse)",
    show: "Doğrulama kodunu göster",
    pending: "Kontrol ediliyor…",
    error:
      "Sayfayı yenileyip parolanızı ve doğrulayıcı kodunu kontrol edin. En az bir dakika arayla, 15 dakikada beş deneme yapılabilir.",
    code: "Doğrulama kodu",
    id: "Webhook kimliği",
    privacy:
      "Kodu gizli tutun. Burada bir dakika sonra gizlenir ve sağlayıcıda 30 dakika içinde sona erer. Sohbete veya günlüklere yapıştırmayın.",
    hidden:
      "Kod gizlendi. Durumunu kontrol etmek için sayfayı yenileyin. Moyasar’da eşleşen webhook’u doğrulayın; bu sayfa doğrulandığını iddia etmez.",
  },
};
export type MoyasarOnboardingStatus = {
  enabled: boolean;
  state: string;
  url?: string;
  event_id?: string;
  webhook_id?: string;
  expires_at?: string;
};
export function MoyasarWebhookOnboarding({
  locale,
  status,
}: {
  locale: "en" | "ar" | "tr";
  status: MoyasarOnboardingStatus;
}) {
  const t = words[locale];
  const [state, action, pending] = useActionState(revealMoyasarCode, {
    attempt: 0,
  });
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    setVisible(!!state.code);
    if (!state.code) return;
    const timer = setTimeout(
      () => setVisible(false),
      Math.max(
        0,
        Math.min(60000, Date.parse(state.expires_at || "") - Date.now()),
      ),
    );
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <section className="m-panel m-content">
      <h2>{t.title}</h2>
      {!status.enabled ? (
        <p>{t.disabled}</p>
      ) : (
        <>
          <p>
            {t.url}: <bdi dir="ltr">{status.url}</bdi>
          </p>
          <p>
            {status.state === "code_received"
              ? t.received
              : status.state === "expired"
                ? t.expired
                : t.waiting}
          </p>
          {status.state === "code_received" && (
            <form key={state.attempt} action={action} aria-busy={pending}>
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="event_id" value={status.event_id} />
              <label>
                {t.password}
                <input
                  type="password"
                  name="password"
                  required
                  maxLength={128}
                  autoComplete="current-password"
                />
              </label>
              <label>
                {t.mfa}
                <input
                  type="password"
                  name="mfa_code"
                  pattern="[0-9]{6,8}"
                  maxLength={8}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                />
              </label>
              <button className="m-button" disabled={pending}>
                {pending ? t.pending : t.show}
              </button>
            </form>
          )}
          {state.error && <p role="alert">{t.error}</p>}
          {state.code &&
            (visible ? (
              <div role="status">
                <p>
                  {t.id}: <bdi>{state.webhook_id}</bdi>
                </p>
                <p>
                  {t.code}:{" "}
                  <strong>
                    <bdi dir="ltr">{state.code}</bdi>
                  </strong>
                </p>
                <p>{t.privacy}</p>
              </div>
            ) : (
              <p role="status">{t.hidden}</p>
            ))}
        </>
      )}
    </section>
  );
}
