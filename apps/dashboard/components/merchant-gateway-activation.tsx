"use client";
import { message } from "@bubbles/locale/merchant-messages";
import { useActionState, useEffect, useRef, useState } from "react";
import { merchantSelectionAction } from "../lib/merchant-selection-actions";
export function MerchantGatewayActivation({
  locale,
  gateway,
  draftRevision,
  revision,
  selected,
  verification,
  checkoutState = selected ? "enabled" : "disabled",
  activeDraftRevision = null,
  currentSaved = false,
  rotationAvailable = false,
  verificationFresh = false,
  draftConfigured = draftRevision > 0,
  initialCooldownSeconds = 0,
}: {
  locale: "en" | "ar" | "tr";
  gateway: string;
  draftRevision: number;
  revision: number;
  selected: string | null;
  verification: string;
  checkoutState?: "enabled" | "disabled";
  activeDraftRevision?: number | null;
  currentSaved?: boolean;
  rotationAvailable?: boolean;
  verificationFresh?: boolean;
  draftConfigured?: boolean;
  initialCooldownSeconds?: number;
}) {
  const [state, action, pending] = useActionState(merchantSelectionAction, {
    revision,
    attempt: 0,
    selectedGateway: selected,
    checkoutState,
    activeDraftRevision,
    currentSaved,
    rotationAvailable,
    verificationFresh,
  });
  const [cooldown, setCooldown] = useState(initialCooldownSeconds);
  useEffect(() => {
    const seconds = state.cooldownSeconds ?? initialCooldownSeconds;
    const deadline = Date.now() + seconds * 1000;
    setCooldown(seconds);
    if (!seconds) return;
    const timer = setInterval(
      () => setCooldown(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))),
      1000,
    );
    return () => clearInterval(timer);
  }, [state.attempt, state.cooldownSeconds, initialCooldownSeconds]);
  const notice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.notice) notice.current?.focus();
  }, [state.attempt, state.notice]);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  const active = state.checkoutState === "enabled";
  const activeHere = active && state.selectedGateway === gateway;
  const href = `/${locale}/payments/setup/${gateway}?environment=test`;
  return (
    <section className="m-panel" data-payment-lifecycle>
      <h2>{message(locale, "m0185")}</h2>
      <p>
        {t("New checkouts", "عمليات الدفع الجديدة", "Yeni ödemeler")}:{" "}
        <strong>
          {active
            ? t("Enabled", "مفعّلة", "Etkin")
            : t("Paused", "متوقفة مؤقتًا", "Duraklatıldı")}
        </strong>
      </p>
      <p>
        {message(locale, "m0186")}{" "}
        <strong>{state.selectedGateway || message(locale, "m0187")}</strong>
        {state.activeDraftRevision
          ? ` · ${t("Credential revision", "إصدار بيانات الاعتماد", "Kimlik bilgisi sürümü")} ${state.activeDraftRevision}`
          : ""}
      </p>
      {activeHere ? (
        <p data-credential-usage>
          {state.currentSaved
            ? t(
                "Checkout is using the current saved credentials.",
                "يستخدم الدفع بيانات الاعتماد المحفوظة الحالية.",
                "Ödeme, mevcut kayıtlı kimlik bilgilerini kullanıyor.",
              )
            : draftConfigured
              ? t(
                  "Replacement credentials are saved but are not in use. Existing checkout still uses the previously selected version. Check the saved account, then rotate explicitly.",
                  "حُفظت بيانات اعتماد بديلة لكنها غير مستخدمة. لا يزال الدفع يستخدم الإصدار المحدد سابقًا. افحص الحساب المحفوظ ثم بدّل بيانات الاعتماد صراحةً.",
                  "Yeni kimlik bilgileri kaydedildi ancak kullanılmıyor. Ödeme önceki seçili sürümü kullanmaya devam ediyor. Kayıtlı hesabı kontrol edin, ardından açıkça değiştirin.",
                )
              : t(
                  "The saved draft is disabled, but checkout still uses the previously selected credentials. Pause new checkouts before revoking any provider keys.",
                  "المسودة المحفوظة معطّلة، لكن الدفع لا يزال يستخدم بيانات الاعتماد المحددة سابقًا. أوقف عمليات الدفع الجديدة قبل إلغاء أي مفاتيح لدى مزوّد الدفع.",
                  "Kayıtlı taslak devre dışı ancak ödeme önceki seçili kimlik bilgilerini kullanıyor. Sağlayıcı anahtarlarını iptal etmeden önce yeni ödemeleri duraklatın.",
                )}
        </p>
      ) : null}
      <p>
        {message(locale, "m0188")}{" "}
        {state.verificationFresh
          ? t(
              "Account read confirmed recently",
              "تم تأكيد قراءة الحساب مؤخرًا",
              "Hesap okuma yakın zamanda doğrulandı",
            )
          : verification === "read_rejected"
            ? t(
                "Account read rejected",
                "رُفضت قراءة الحساب",
                "Hesap okuma reddedildi",
              )
            : t(
                "Check the saved account before enabling or rotating.",
                "افحص الحساب المحفوظ قبل التفعيل أو التبديل.",
                "Etkinleştirmeden veya değiştirmeden önce kayıtlı hesabı kontrol edin.",
              )}
      </p>
      <p>{message(locale, "m0189")}</p>
      <p>{message(locale, "m0190")}</p>
      <p>
        {t(
          "Pausing stops new payment sessions. Existing payments, callbacks and refunds keep their original encrypted account binding. Saving or disabling a credential draft does not pause checkout.",
          "يوقف الإيقاف المؤقت جلسات الدفع الجديدة. تحتفظ المدفوعات الحالية وإشعاراتها والمبالغ المستردة بارتباطها المشفّر بالحساب الأصلي. حفظ مسودة بيانات الاعتماد أو تعطيلها لا يوقف الدفع.",
          "Duraklatma yeni ödeme oturumlarını durdurur. Mevcut ödemeler, geri çağrılar ve iadeler özgün şifreli hesap bağlantılarını korur. Kimlik bilgisi taslağını kaydetmek veya devre dışı bırakmak ödemeyi duraklatmaz.",
        )}
      </p>
      <p>
        {t(
          "Do not revoke old provider keys while existing payments or refunds still need that account. Rotation does not erase old credentials or move existing payments.",
          "لا تُلغِ مفاتيح المزوّد القديمة ما دامت المدفوعات أو المبالغ المستردة الحالية تحتاج إلى ذلك الحساب. التبديل لا يمسح البيانات القديمة ولا ينقل المدفوعات الحالية.",
          "Mevcut ödemeler veya iadeler bu hesaba ihtiyaç duyarken eski sağlayıcı anahtarlarını iptal etmeyin. Değiştirme eski kimlik bilgilerini silmez veya mevcut ödemeleri taşımaz.",
        )}
      </p>
      {state.notice && !pending ? (
        <p
          ref={notice}
          tabIndex={-1}
          role={state.notice === "error" ? "alert" : "status"}
        >
          {state.notice === "error"
            ? t(
                "The outcome could not be confirmed. Reload saved status before another operation; do not repeat an uncertain change.",
                "تعذر تأكيد النتيجة. أعد تحميل الحالة قبل إجراء آخر؛ لا تكرر تغييرًا غير مؤكّد.",
                "Sonuç doğrulanamadı. Başka bir işlemden önce kayıtlı durumu yeniden yükleyin; belirsiz bir değişikliği tekrarlamayın.",
              )
            : state.notice === "rotated"
              ? t(
                  "New checkouts now use the replacement credentials. Existing payments remain on their original account.",
                  "تستخدم عمليات الدفع الجديدة الآن بيانات الاعتماد البديلة. تظل المدفوعات الحالية مرتبطة بالحساب الأصلي.",
                  "Yeni ödemeler artık yeni kimlik bilgilerini kullanıyor. Mevcut ödemeler özgün hesaplarında kalır.",
                )
              : state.notice === "verified"
                ? message(locale, "m0192")
                : state.notice === "enabled"
                  ? message(locale, "m0193")
                  : message(locale, "m0194")}
        </p>
      ) : null}
      <p>
        <a href={href}>
          {t(
            "Reload saved payment status",
            "إعادة تحميل حالة الدفع المحفوظة",
            "Kayıtlı ödeme durumunu yeniden yükle",
          )}
        </a>
      </p>
      {cooldown > 0 ? (
        <p data-payment-cooldown>
          {t(
            "For security, wait before the next protected change. Seconds remaining:",
            "للأمان، انتظر قبل التغيير المحمي التالي. الثواني المتبقية:",
            "Güvenlik için sonraki korumalı değişiklikten önce bekleyin. Kalan saniye:",
          )}{" "}
          {cooldown}
        </p>
      ) : null}
      <noscript>
        <p>
          {t(
            "After waiting, reload saved payment status to continue.",
            "بعد الانتظار، أعد تحميل حالة الدفع المحفوظة للمتابعة.",
            "Bekledikten sonra devam etmek için kayıtlı ödeme durumunu yeniden yükleyin.",
          )}
        </p>
      </noscript>
      <form action={action} aria-busy={pending}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="gateway" value={gateway} />
        <input type="hidden" name="draft_revision" value={draftRevision} />
        <input type="hidden" name="revision" value={state.revision} />
        <fieldset
          key={state.attempt}
          disabled={pending || state.notice === "error" || cooldown > 0}
          style={{ minWidth: 0 }}
        >
          <legend>
            {t(
              "Authorize a payment setting change",
              "تفويض تغيير إعداد الدفع",
              "Ödeme ayarı değişikliğini yetkilendir",
            )}
          </legend>
          <label>
            {message(locale, "m0195")}
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
            />
          </label>
          <label>
            {message(locale, "m0196")}
            <input
              name="mfa_code"
              type="password"
              autoComplete="one-time-code"
              pattern="[0-9]{6,8}"
              maxLength={8}
            />
          </label>
          <label>
            <input type="checkbox" name="confirm_checkout" value="yes" />
            {message(locale, "m0197")}
          </label>
          <button
            name="operation"
            value="verify"
            disabled={!draftConfigured || draftRevision < 1}
          >
            {message(locale, "m0198")}
          </button>
          <button
            name="operation"
            value="enable"
            disabled={
              !draftConfigured ||
              draftRevision < 1 ||
              activeHere ||
              !state.verificationFresh
            }
          >
            {message(locale, "m0199")}
          </button>
          <button
            name="operation"
            value="rotate"
            disabled={
              !activeHere ||
              !state.rotationAvailable ||
              !state.verificationFresh ||
              !draftConfigured
            }
          >
            {t(
              "Use replacement credentials for new checkouts",
              "استخدام بيانات الاعتماد البديلة لعمليات الدفع الجديدة",
              "Yeni ödemeler için yeni kimlik bilgilerini kullan",
            )}
          </button>
          <button name="operation" value="disable" disabled={!active}>
            {t(
              "Pause new checkouts",
              "إيقاف عمليات الدفع الجديدة مؤقتًا",
              "Yeni ödemeleri duraklat",
            )}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
