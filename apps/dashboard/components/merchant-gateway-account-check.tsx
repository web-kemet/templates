"use client";
import { useActionState, useEffect, useRef } from "react";
import { checkGatewayAccount } from "../lib/gateway-account-check-actions";
import type { GatewayAccountCheck } from "../lib/gateway-account-check-state";
export function MerchantGatewayAccountCheck({
  locale,
  initial,
}: {
  locale: "en" | "ar" | "tr";
  initial: GatewayAccountCheck;
}) {
  const [state, action, pending] = useActionState(checkGatewayAccount, {
    status: initial,
    attempt: 0,
  });
  const notice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.notice) notice.current?.focus();
  }, [state.attempt, state.notice]);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  const labels = {
    not_checked: t("Not checked", "لم يُفحص", "Kontrol edilmedi"),
    read_confirmed: t(
      "Account read accepted",
      "تم قبول قراءة الحساب",
      "Hesap okuma kabul edildi",
    ),
    read_rejected: t(
      "Account read rejected",
      "رُفضت قراءة الحساب",
      "Hesap okuma reddedildi",
    ),
    unavailable: t(
      "Check unavailable",
      "الفحص غير متاح",
      "Kontrol kullanılamıyor",
    ),
    expired: t("Check expired", "انتهت صلاحية الفحص", "Kontrolün süresi doldu"),
  };
  const href = `/${locale}/payments/setup/${state.status.gateway}?environment=${state.status.environment}`;
  return (
    <section className="m-panel">
      <h2>
        {t(
          "Check saved account access",
          "فحص الوصول إلى الحساب المحفوظ",
          "Kayıtlı hesap erişimini kontrol et",
        )}
      </h2>
      <p>
        {t(
          "This checks the saved credentials against the selected account environment. It does not create a payment, verify webhook delivery or approve live checkout.",
          "يفحص هذا الإجراء بيانات الاعتماد المحفوظة في بيئة الحساب المحددة. لا ينشئ دفعة ولا يتحقق من وصول إشعارات الدفع ولا يوافق على الدفع الفعلي.",
          "Bu işlem kayıtlı kimlik bilgilerini seçilen hesap ortamında kontrol eder. Ödeme oluşturmaz, webhook teslimatını doğrulamaz veya canlı ödemeyi onaylamaz.",
        )}
      </p>
      <p>
        {t("Environment", "البيئة", "Ortam")}:{" "}
        <strong>
          {state.status.environment === "live"
            ? t("Live account", "حساب فعلي", "Canlı hesap")
            : t("Test account", "حساب اختبار", "Test hesabı")}
        </strong>
      </p>
      <p>
        {t("Account status", "حالة الحساب", "Hesap durumu")}:{" "}
        {labels[state.status.result]}
      </p>
      {!state.status.available ? (
        <p>
          {t(
            "Account checks are not enabled for this installation. Saved credentials remain inactive.",
            "فحوص الحساب غير مفعّلة لهذا التثبيت. تظل بيانات الاعتماد المحفوظة غير نشطة.",
            "Bu kurulumda hesap kontrolleri etkin değil. Kayıtlı kimlik bilgileri etkinleştirilmez.",
          )}
        </p>
      ) : null}
      {state.notice ? (
        <p
          ref={notice}
          tabIndex={-1}
          role={state.notice === "error" ? "alert" : "status"}
        >
          {state.notice === "error"
            ? t(
                "The result could not be confirmed. Reload the saved status before another attempt.",
                "تعذر تأكيد النتيجة. أعد تحميل الحالة المحفوظة قبل محاولة أخرى.",
                "Sonuç doğrulanamadı. Yeni bir denemeden önce kayıtlı durumu yeniden yükleyin.",
              )
            : t(
                "Account check recorded. This is not payment activation.",
                "سُجل فحص الحساب. هذا ليس تفعيلًا للدفع.",
                "Hesap kontrolü kaydedildi. Bu, ödeme etkinleştirmesi değildir.",
              )}
        </p>
      ) : null}
      <p>
        <a href={href}>
          {t(
            "Reload saved status",
            "إعادة تحميل الحالة المحفوظة",
            "Kayıtlı durumu yeniden yükle",
          )}
        </a>
      </p>
      <form action={action} aria-busy={pending}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="gateway" value={state.status.gateway} />
        <input
          type="hidden"
          name="environment"
          value={state.status.environment}
        />
        <input
          type="hidden"
          name="draft_revision"
          value={state.status.draft_revision}
        />
        <fieldset
          key={state.attempt}
          disabled={
            pending ||
            state.notice === "error" ||
            !state.status.available ||
            !state.status.configured
          }
          style={{ minWidth: 0 }}
        >
          <legend>
            {t(
              "Confirm account read",
              "تأكيد قراءة الحساب",
              "Hesap okumayı onayla",
            )}
          </legend>
          <label>
            {t("Current password", "كلمة المرور الحالية", "Mevcut parola")}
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
              maxLength={8}
              pattern="[0-9]{6,8}"
              autoComplete="one-time-code"
            />
          </label>
          <label>
            <input
              type="checkbox"
              name="confirm_account_read"
              value="yes"
              required
            />
            {t(
              "I authorize an account-access check only.",
              "أفوّض فحص الوصول إلى الحساب فقط.",
              "Yalnızca hesap erişimi kontrolüne izin veriyorum.",
            )}
          </label>
          <button type="submit">
            {t(
              "Check saved account",
              "فحص الحساب المحفوظ",
              "Kayıtlı hesabı kontrol et",
            )}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
