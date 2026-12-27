"use client";
import { useActionState, useEffect, useRef } from "react";
import { updateSaudiFiscalSetup } from "../lib/saudi-fiscal-actions";
import type { FiscalSetup } from "../lib/saudi-fiscal-state";
export function MerchantSaudiOnboarding({
  locale,
  initial,
  commandKey,
}: {
  locale: "en" | "ar" | "tr";
  initial: FiscalSetup;
  commandKey: string;
}) {
  const [state, action, pending] = useActionState(updateSaudiFiscalSetup, {
    status: initial,
    key: commandKey,
    attempt: 0,
  });
  const notice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.notice) notice.current?.focus();
  }, [state.attempt, state.notice]);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  const disabled = pending || state.notice === "error";
  const statusLabels = {
    not_started: t("Not enrolled", "لم يُسجّل", "Kayıt yapılmadı"),
    dispatching: t(
      "Request in progress — do not resend",
      "الطلب قيد التنفيذ — لا تعِد الإرسال",
      "İstek sürüyor — yeniden göndermeyin",
    ),
    unconfirmed: t(
      "Result unknown — reconciliation required",
      "النتيجة غير مؤكدة — تلزم المراجعة",
      "Sonuç bilinmiyor — mutabakat gerekli",
    ),
    authentication_failed: t(
      "Authority access rejected — review enrollment",
      "رُفض الوصول — راجع التسجيل",
      "Yetkili sistem erişimi reddedildi — kaydı inceleyin",
    ),
    rejected: t("Enrollment rejected", "رُفض التسجيل", "Kayıt reddedildi"),
    issued_pending_validation: t(
      "Simulation certificate received — validation required",
      "استُلمت شهادة المحاكاة — يلزم التحقق",
      "Simülasyon sertifikası alındı — doğrulama gerekli",
    ),
  };
  function Security({
    operation,
  }: {
    operation: "prepare" | "enroll" | "retire";
  }) {
    return (
      <>
        <label>
          {t("Current password", "كلمة المرور الحالية", "Mevcut parola")}
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={128}
            required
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
            autoComplete="one-time-code"
            pattern="[0-9]{6,8}"
            maxLength={8}
          />
        </label>
        <label>
          <input type="checkbox" name="consent" value="yes" required />
          {operation === "prepare"
            ? t(
                "I confirm these business details for simulation onboarding only.",
                "أؤكد بيانات المنشأة للتسجيل في المحاكاة فقط.",
                "Bu işletme bilgilerini yalnızca simülasyon kaydı için onaylıyorum.",
              )
            : operation === "enroll"
              ? t(
                  "Send this one-time code to the ZATCA simulation service once. This does not authorize production invoicing.",
                  "أرسل هذا الرمز مرة واحدة إلى خدمة محاكاة الهيئة. هذا لا يجيز إصدار فواتير فعلية.",
                  "Bu tek kullanımlık kodu ZATCA simülasyon hizmetine bir kez gönder. Bu işlem gerçek fatura düzenleme yetkisi vermez.",
                )
              : t(
                  "Retire this identity and erase its stored private credentials. This is irreversible and does not revoke certificates at the authority or erase backups.",
                  "عطّل هذه الهوية وامسح بياناتها السرية المحفوظة نهائيًا. لا يلغي هذا الشهادة لدى الهيئة ولا يمسح النسخ الاحتياطية.",
                  "Bu kimliği devreden çıkar ve kayıtlı özel kimlik bilgilerini sil. Bu işlem geri alınamaz; yetkili sistemdeki sertifikaları iptal etmez veya yedekleri silmez.",
                )}
        </label>
      </>
    );
  }
  const fields = [
    [
      "common_name",
      t("Device name", "اسم الجهاز", "Cihaz adı"),
      t(
        "A recognizable name for this invoicing device.",
        "اسم واضح لجهاز الفوترة.",
        "Bu faturalama cihazı için tanınabilir bir ad.",
      ),
    ],
    [
      "organization",
      t(
        "Registered business name",
        "اسم المنشأة المسجّل",
        "Kayıtlı işletme adı",
      ),
      "",
    ],
    [
      "organizational_unit",
      t("Branch or department", "الفرع أو القسم", "Şube veya bölüm"),
      t(
        "For a VAT group, enter the ten-digit branch identifier.",
        "للمجموعة الضريبية، أدخل معرّف الفرع المكوّن من عشرة أرقام.",
        "KDV grubu için on haneli şube kimliğini girin.",
      ),
    ],
    [
      "vat_number",
      t(
        "Saudi VAT registration number",
        "الرقم الضريبي السعودي",
        "Suudi Arabistan KDV kayıt numarası",
      ),
      t(
        "15 digits, starting and ending with 3.",
        "15 رقمًا تبدأ وتنتهي بالرقم 3.",
        "3 ile başlayıp biten 15 hane.",
      ),
    ],
    [
      "serial_number",
      t(
        "Device registration identifier",
        "معرّف تسجيل الجهاز",
        "Cihaz kayıt tanımlayıcısı",
      ),
      t(
        "Use 1-manufacturer|2-model|3-serial, for example 1-Store|2-Online|3-Device001.",
        "استخدم 1-manufacturer|2-model|3-serial مثل 1-Store|2-Online|3-Device001.",
        "1-üretici|2-model|3-seri biçimini kullanın; örneğin 1-Store|2-Online|3-Device001. ASCII harfleri ve rakamlar kullanın.",
      ),
    ],
    [
      "registered_address",
      t("Registered address", "العنوان المسجّل", "Kayıtlı adres"),
      "",
    ],
    [
      "business_category",
      t("Business activity", "النشاط التجاري", "İşletme faaliyeti"),
      "",
    ],
  ] as const;
  return (
    <>
      <p>
        {t(
          "Prepare your Saudi invoicing identity and complete simulation enrollment here. Simulation certificates cannot be used for legal production invoices.",
          "جهّز هوية الفوترة السعودية وأكمل التسجيل في المحاكاة هنا. لا تُستخدم شهادات المحاكاة لإصدار فواتير فعلية نظامية.",
          "Suudi Arabistan faturalama kimliğinizi hazırlayın ve simülasyon kaydını burada tamamlayın. Simülasyon sertifikaları yasal gerçek faturalar için kullanılamaz.",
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
                "The result could not be confirmed. Reload saved status before another operation. Do not resend an enrollment code to recover an unknown result.",
                "تعذر تأكيد النتيجة. أعد تحميل الحالة قبل أي إجراء آخر. لا تعِد إرسال رمز التسجيل لاستعادة نتيجة غير مؤكدة.",
                "Sonuç doğrulanamadı. Başka bir işlemden önce kayıtlı durumu yeniden yükleyin. Bilinmeyen bir sonucu kurtarmak için kayıt kodunu yeniden göndermeyin.",
              )
            : t(
                "Saved status updated. Production invoicing remains unavailable.",
                "تم تحديث الحالة المحفوظة. لم يُفعّل إصدار الفواتير الفعلية.",
                "Kayıtlı durum güncellendi. Gerçek faturalama kullanıma açılmadı.",
              )}
        </p>
      ) : null}
      <p>
        {t(
          "For security, allow one minute between protected changes. Repeated attempts can pause changes for fifteen minutes.",
          "للأمان، انتظر دقيقة بين التغييرات المحمية. قد تؤدي المحاولات المتكررة إلى إيقاف التغييرات لمدة خمس عشرة دقيقة.",
          "Güvenlik için korumalı değişiklikler arasında bir dakika bekleyin. Tekrarlanan denemeler değişiklikleri on beş dakika duraklatabilir.",
        )}
      </p>
      <p>
        <a href={`/${locale}/settings/invoicing`}>
          {t(
            "Reload saved status",
            "إعادة تحميل الحالة المحفوظة",
            "Kayıtlı durumu yeniden yükle",
          )}
        </a>
      </p>
      <section className="m-panel">
        <h2>
          {t(
            "1. Register an invoicing device",
            "١. تسجيل جهاز فوترة",
            "1. Faturalama cihazını kaydet",
          )}
        </h2>
        <form action={action} aria-busy={pending}>
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="operation" value="prepare" />
          <fieldset
            key={`prepare-${state.attempt}`}
            disabled={disabled || state.status.identities.length >= 100}
            style={{ minWidth: 0 }}
          >
            <legend>
              {t(
                "Business and device details",
                "بيانات المنشأة والجهاز",
                "İşletme ve cihaz bilgileri",
              )}
            </legend>
            {fields.map(([field, label, help]) => (
              <label key={field}>
                {label}
                <input
                  name={field}
                  required
                  maxLength={
                    field === "vat_number"
                      ? 15
                      : field === "registered_address"
                        ? 500
                        : 200
                  }
                  defaultValue={state.draft?.[field] ?? ""}
                  {...(field === "vat_number"
                    ? {
                        inputMode: "numeric" as const,
                        pattern: "3[0-9]{13}3",
                      }
                    : {})}
                  aria-describedby={help ? `fiscal-${field}-help` : undefined}
                />
                {help ? (
                  <small id={`fiscal-${field}-help`}>{help}</small>
                ) : null}
              </label>
            ))}
            <label>
              {t("Invoice types", "أنواع الفواتير", "Fatura türleri")}
              <select
                name="invoice_type"
                defaultValue={state.draft?.invoice_type ?? "1100"}
              >
                <option value="1100">
                  {t(
                    "Standard and simplified",
                    "قياسية ومبسّطة",
                    "Standart ve basitleştirilmiş",
                  )}
                </option>
                <option value="1000">
                  {t("Standard only", "قياسية فقط", "Yalnızca standart")}
                </option>
                <option value="0100">
                  {t(
                    "Simplified only",
                    "مبسّطة فقط",
                    "Yalnızca basitleştirilmiş",
                  )}
                </option>
              </select>
            </label>
            <Security operation="prepare" />
            <button type="submit">
              {t(
                "Prepare device identity",
                "تجهيز هوية الجهاز",
                "Cihaz kimliğini hazırla",
              )}
            </button>
          </fieldset>
        </form>
        {state.status.identities.length >= 100 ? (
          <p>
            {t(
              "Device history limit reached. Contact your installation operator.",
              "تم بلوغ حد سجل الأجهزة. تواصل مع مسؤول التثبيت.",
              "Cihaz geçmişi sınırına ulaşıldı. Kurulum yöneticinizle iletişime geçin.",
            )}
          </p>
        ) : null}
      </section>
      <h2>
        {t(
          "2. Enrollment and saved devices",
          "٢. التسجيل والأجهزة المحفوظة",
          "2. Kayıt ve kayıtlı cihazlar",
        )}
      </h2>
      {!state.status.enrollment_enabled ? (
        <p>
          {t(
            "Authority enrollment is disabled for this installation. Device preparation is available; contact your operator before obtaining a simulation code.",
            "التسجيل لدى الهيئة معطّل لهذا التثبيت. يمكنك تجهيز الجهاز؛ تواصل مع المسؤول قبل الحصول على رمز محاكاة.",
            "Bu kurulumda yetkili sisteme kayıt kapalı. Cihaz hazırlığı kullanılabilir; simülasyon kodu almadan önce yöneticinizle iletişime geçin.",
          )}
        </p>
      ) : null}
      {!state.status.identities.length ? (
        <p>
          {t(
            "No saved invoicing devices.",
            "لا توجد أجهزة فوترة محفوظة.",
            "Kayıtlı faturalama cihazı yok.",
          )}
        </p>
      ) : null}
      {state.status.identities.map((i) => (
        <section
          className="m-panel"
          key={i.version}
          style={{ overflowWrap: "anywhere" }}
        >
          <h3>{i.identity.common_name}</h3>
          <p>
            {i.identity.organization} — {i.identity.vat_number}
          </p>
          <p>{i.identity.serial_number}</p>
          <p>
            {i.retired
              ? t(
                  "Retired — private credentials erased",
                  "معطّل — مُسحت البيانات السرية",
                  "Devreden çıkarıldı — özel kimlik bilgileri silindi",
                )
              : statusLabels[i.state]}
          </p>
          {i.reconciliation_required && !i.retired ? (
            <p>
              {t(
                "This request cannot be retried automatically. Ask your operator to reconcile it with the authority before replacing or retiring this device.",
                "لا يمكن إعادة هذا الطلب تلقائيًا. اطلب من المسؤول مطابقته مع الهيئة قبل استبدال الجهاز أو تعطيله.",
                "Bu istek otomatik olarak yeniden denenemez. Cihazı değiştirmeden veya devreden çıkarmadan önce yöneticinizden yetkili sistemle mutabakat sağlamasını isteyin.",
              )}
            </p>
          ) : null}
          {!i.retired &&
          i.state === "not_started" &&
          state.status.enrollment_enabled ? (
            <form action={action} aria-busy={pending}>
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="operation" value="enroll" />
              <input type="hidden" name="version" value={i.version} />
              <fieldset
                key={`enroll-${state.attempt}`}
                disabled={disabled}
                style={{ minWidth: 0 }}
              >
                <legend>
                  {t(
                    "Enroll with the simulation service",
                    "التسجيل في خدمة المحاكاة",
                    "Simülasyon hizmetine kaydol",
                  )}
                </legend>
                <p>
                  {t(
                    "Obtain a six-digit code in the ZATCA simulation portal for this device. It is used once and is not stored.",
                    "احصل على رمز من ستة أرقام لهذا الجهاز من بوابة محاكاة الهيئة. يُستخدم مرة واحدة ولا يُحفظ.",
                    "ZATCA simülasyon portalından bu cihaz için altı haneli bir kod alın. Kod bir kez kullanılır ve saklanmaz.",
                  )}
                </p>
                <label>
                  {t(
                    "Simulation enrollment code",
                    "رمز التسجيل في المحاكاة",
                    "Simülasyon kayıt kodu",
                  )}
                  <input
                    name="otp"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    minLength={6}
                    maxLength={6}
                    required
                    autoComplete="off"
                  />
                </label>
                <Security operation="enroll" />
                <button type="submit">
                  {t(
                    "Send enrollment request once",
                    "إرسال طلب التسجيل مرة واحدة",
                    "Kayıt isteğini bir kez gönder",
                  )}
                </button>
              </fieldset>
            </form>
          ) : null}
          {!i.retired ? (
            <details>
              <summary>
                {t(
                  "Retire this device",
                  "تعطيل هذا الجهاز",
                  "Bu cihazı devreden çıkar",
                )}
              </summary>
              <form action={action} aria-busy={pending}>
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="operation" value="retire" />
                <input type="hidden" name="version" value={i.version} />
                <fieldset
                  key={`retire-${state.attempt}`}
                  disabled={disabled}
                  style={{ minWidth: 0 }}
                >
                  <legend>
                    {t(
                      "Permanent retirement",
                      "تعطيل نهائي",
                      "Kalıcı olarak devreden çıkarma",
                    )}
                  </legend>
                  <Security operation="retire" />
                  <button type="submit">
                    {t(
                      "Retire device and erase private credentials",
                      "تعطيل الجهاز ومسح بياناته السرية",
                      "Cihazı devreden çıkar ve özel kimlik bilgilerini sil",
                    )}
                  </button>
                </fieldset>
              </form>
            </details>
          ) : null}
        </section>
      ))}
    </>
  );
}
