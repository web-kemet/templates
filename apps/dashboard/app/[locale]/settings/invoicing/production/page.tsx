import { randomBytes } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../../components/merchant-shell";
import { MerchantSubmit } from "../../../../../components/merchant-submit";
export const metadata = { referrer: "same-origin" as const };
import {
  parseProductionIssuer,
  type ProductionIssuerState as Data,
} from "../../../../../lib/saudi-production-state";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ result?: string; source?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const query = await searchParams;
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  let data: Data | undefined;
  try {
    data = parseProductionIssuer(await admin("/saudi-production"));
  } catch {}
  let archive: { id: string; number: string; kind: string }[] = [];
  if (!data?.enabled)
    try {
      const r = await admin<{ items: typeof archive }>(
        "/saudi-production/archive",
      );
      if (
        !Array.isArray(r.items) ||
        r.items.length > 100 ||
        r.items.some(
          (i) =>
            !/^spi_[a-f0-9]{64}$/.test(i.id) ||
            !/^SA-[0-9]{10,15}$/.test(i.number) ||
            !["invoice", "credit_note"].includes(i.kind),
        )
      )
        throw Error();
      archive = r.items;
    } catch {}
  async function action(form: FormData) {
    "use server";
    await requireMerchant(locale);
    const operation = String(form.get("operation") ?? "");
    let result = "review";
    try {
      const value = (key: string) => String(form.get(key) ?? "");
      const party = (prefix: string) => ({
        name: value(prefix + "name"),
        vat_number: value(prefix + "vat_number"),
        commercial_registration: value(prefix + "commercial_registration"),
        address: {
          street: value(prefix + "street"),
          building: value(prefix + "building"),
          district: value(prefix + "district"),
          city: value(prefix + "city"),
          postal_code: value(prefix + "postal_code"),
          country: "SA",
          additional_number: value(prefix + "additional_number"),
        },
      });
      const common = {
        operation,
        revision: value("revision"),
        password: value("password"),
        mfa_code: value("mfa_code"),
        confirmation: value("confirmation"),
      };
      let command: unknown;
      if (operation === "prepare")
        command = {
          ...common,
          key: value("key"),
          identity: Object.fromEntries(
            [
              "common_name",
              "organization",
              "organizational_unit",
              "serial_number",
              "vat_number",
              "invoice_type",
              "registered_address",
              "business_category",
            ].map((k) => [
              k,
              k === "organization"
                ? value("seller_name")
                : k === "vat_number"
                  ? value("seller_vat_number")
                  : value(k),
            ]),
          ),
          seller: party("seller_"),
        };
      else if (operation === "activate") {
        const raw = value("chain");
        if (raw.length > 80000) throw Error();
        const chain = raw.match(
          /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g,
        );
        if (
          !chain?.length ||
          raw
            .replace(
              /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g,
              "",
            )
            .trim()
        )
          throw Error();
        command = {
          ...common,
          version: value("version"),
          token: value("token"),
          secret: value("secret"),
          chain,
        };
      } else if (operation === "pause" || operation === "resume")
        command = { ...common, version: value("version") };
      else if (operation === "issue")
        command = {
          ...common,
          source_id: value("source_id"),
          invoice_type: value("invoice_type"),
          buyer: value("invoice_type") === "standard" ? party("buyer_") : null,
        };
      else if (operation === "submit" || operation === "reconcile")
        command = { ...common, invoice_id: value("invoice_id") };
      else throw Error();
      await admin("/saudi-production", command);
      result = "recorded";
    } catch {}
    redirect(`/${locale}/settings/invoicing/production?result=${result}`);
  }
  const field = (
    name: string,
    label: string,
    options: {
      type?: string;
      required?: boolean;
      defaultValue?: string;
      pattern?: string;
    } = {},
  ) => (
    <label style={{ display: "block", marginBlock: 12 }} key={name}>
      {label}
      <input
        name={name}
        type={options.type ?? "text"}
        required={options.required !== false}
        defaultValue={options.defaultValue}
        pattern={options.pattern}
        maxLength={name === "token" ? 24000 : 500}
        autoComplete="off"
      />
    </label>
  );
  const parties = (prefix: string) => (
    <>
      {field(
        prefix + "name",
        t("Registered name", "الاسم المسجل", "Kayıtlı ad"),
      )}
      {field(
        prefix + "vat_number",
        t("VAT number", "الرقم الضريبي", "KDV numarası"),
        { pattern: "3[0-9]{13}3" },
      )}
      {field(
        prefix + "commercial_registration",
        t("Commercial registration", "السجل التجاري", "Ticaret sicil numarası"),
        { pattern: "[0-9]{10}" },
      )}
      {field(prefix + "street", t("Street", "الشارع", "Sokak"))}
      {field(
        prefix + "building",
        t("Building number", "رقم المبنى", "Bina numarası"),
        { pattern: "[0-9]{4}" },
      )}
      {field(prefix + "district", t("District", "الحي", "Mahalle"))}
      {field(prefix + "city", t("City", "المدينة", "Şehir"))}
      {field(
        prefix + "postal_code",
        t("Postal code", "الرمز البريدي", "Posta kodu"),
        { pattern: "[0-9]{5}" },
      )}
      {field(
        prefix + "additional_number",
        t(
          "Additional address number",
          "الرقم الإضافي للعنوان",
          "Ek adres numarası",
        ),
        { pattern: "[0-9]{4}" },
      )}
    </>
  );
  const confirm = (operation: string) => (
    <>
      <input type="hidden" name="operation" value={operation} />
      <input type="hidden" name="revision" value={data?.revision ?? ""} />
      {field(
        "password",
        t("Current password", "كلمة المرور الحالية", "Geçerli parola"),
        { type: "password" },
      )}
      {field(
        "mfa_code",
        t(
          "Authenticator code, if enabled",
          "رمز المصادقة إن كانت مفعّلة",
          "Etkinse doğrulayıcı kodu",
        ),
        { required: false },
      )}
      <label>
        <input
          type="checkbox"
          name="confirmation"
          value={"production_" + operation}
          required
        />
        {operation === "reconcile"
          ? t(
              "I reviewed the authority outcome. Resubmit only this exact signed document with its original UUID and number; never create another invoice.",
              "راجعت نتيجة الهيئة. أعد إرسال المستند الموقّع نفسه بمعرّفه ورقمه الأصليين دون إنشاء فاتورة جديدة.",
              "Yetkili sistemdeki sonucu inceledim. Yalnızca aynı imzalı belgeyi özgün UUID ve numarayla yeniden gönder; yeni fatura oluşturma.",
            )
          : t(
              "Confirm this production invoicing action",
              "أؤكد إجراء الفوترة الفعلية هذا",
              "Bu gerçek faturalama işlemini onaylıyorum",
            )}
      </label>
      <MerchantSubmit>{t("Confirm", "تأكيد", "Onayla")}</MerchantSubmit>
    </>
  );
  return (
    <MerchantShell locale={locale} active="settings">
      <h1>
        {t(
          "Saudi production invoicing",
          "الفوترة السعودية الفعلية",
          "Suudi Arabistan gerçek faturalama",
        )}
      </h1>
      <p>
        <a href={`/${locale}/settings/invoicing`}>
          {t("Back to invoicing", "العودة إلى الفوترة", "Faturalamaya dön")}
        </a>{" "}
        ·{" "}
        <a href={`/${locale}/orders/invoices`}>
          {t("Order documents", "مستندات الطلبات", "Sipariş belgeleri")}
        </a>{" "}
        ·{" "}
        <a href={`/${locale}/settings/invoicing/production`}>
          {t("Reload status", "إعادة تحميل الحالة", "Durumu yeniden yükle")}
        </a>
      </p>
      {query.result ? (
        <p role="status">
          {query.result === "recorded"
            ? t(
                "Action recorded. Check the status below before acting again.",
                "سُجل الإجراء. راجع الحالة أدناه قبل تكراره.",
                "İşlem kaydedildi. Yeniden işlem yapmadan önce aşağıdaki durumu kontrol edin.",
              )
            : t(
                "Action not confirmed. Reload status before retrying. Check your password, certificate, seller information and authority outcome; do not create a replacement invoice.",
                "لم يتأكد الإجراء. أعد تحميل الحالة قبل المحاولة. افحص كلمة المرور والشهادة وبيانات البائع ونتيجة الهيئة؛ لا تنشئ فاتورة بديلة.",
                "İşlem doğrulanmadı. Yeniden denemeden önce durumu yükleyin. Parolayı, sertifikayı, satıcı bilgilerini ve yetkili sistemdeki sonucu kontrol edin; yerine yeni fatura oluşturmayın.",
              )}
        </p>
      ) : null}
      {!data ? (
        <p role="alert">
          {t(
            "Invoicing status unavailable. Reload or contact your installation operator.",
            "حالة الفوترة غير متاحة. أعد التحميل أو تواصل مع مسؤول التثبيت.",
            "Faturalama durumu kullanılamıyor. Yeniden yükleyin veya kurulum yöneticisine başvurun.",
          )}
        </p>
      ) : !data.enabled ? (
        <p>
          {t(
            "Production issuer is disabled for this installation.",
            "مُصدر الفواتير الفعلية غير مفعّل لهذا التثبيت.",
            "Bu kurulumda gerçek fatura düzenleyicisi etkin değil.",
          )}
        </p>
      ) : (
        <>
          <p role="status">
            {data.paused
              ? t(
                  "Issuance and submissions are paused.",
                  "إصدار الفواتير وإرسالها متوقفان.",
                  "Fatura düzenleme ve gönderimler duraklatıldı.",
                )
              : t(
                  "Production identity is active.",
                  "هوية الفوترة الفعلية نشطة.",
                  "Gerçek faturalama kimliği etkin.",
                )}
          </p>
          <p>
            {data.submission_enabled
              ? t(
                  "Authority submission is enabled. Signed documents are submitted by the scheduled worker.",
                  "الإرسال إلى الهيئة مفعّل. تُرسل المستندات الموقّعة عبر المعالجة المجدولة.",
                  "Yetkili sisteme gönderim etkin. İmzalı belgeler zamanlanmış işlemle gönderilir.",
                )
              : t(
                  "Authority submission is disabled. Signing does not prove authority acceptance.",
                  "الإرسال إلى الهيئة غير مفعّل. التوقيع لا يثبت قبول الهيئة.",
                  "Yetkili sisteme gönderim kapalı. İmzalama, yetkili sistemin kabulünü kanıtlamaz.",
                )}
          </p>
          <details>
            <summary>
              {t(
                "Prepare a production signing identity",
                "إعداد هوية توقيع فعلية",
                "Gerçek imzalama kimliği hazırla",
              )}
            </summary>
            <p>
              {t(
                "The private key stays encrypted in this installation. Use the CSR below to complete ZATCA production onboarding and obtain a production CSID. Import only its issued certificate and secret; simulation credentials are not accepted.",
                "يبقى المفتاح الخاص مشفرًا في هذا التثبيت. استخدم طلب الشهادة أدناه لاستكمال الربط الفعلي مع الهيئة والحصول على معرّف CSID فعلي. استورد الشهادة والسر الصادرين فقط؛ لا تُقبل بيانات المحاكاة.",
                "Özel anahtar bu kurulumda şifreli kalır. Aşağıdaki sertifika isteğiyle ZATCA gerçek ortam kaydını tamamlayıp gerçek CSID alın. Yalnızca verilen sertifika ve gizli değeri içe aktarın; simülasyon bilgileri kabul edilmez.",
              )}
            </p>
            <form action={action}>
              <input
                type="hidden"
                name="key"
                value={randomBytes(16).toString("hex")}
              />
              {parties("seller_")}
              {field(
                "common_name",
                t(
                  "Device common name",
                  "الاسم الشائع للجهاز",
                  "Cihaz ortak adı",
                ),
              )}
              {field(
                "organizational_unit",
                t(
                  "Branch / organizational unit",
                  "الفرع / الوحدة التنظيمية",
                  "Şube / kuruluş birimi",
                ),
              )}
              {field(
                "serial_number",
                t(
                  "EGS serial: 1-provider|2-model|3-serial",
                  "تسلسل الجهاز: 1-provider|2-model|3-serial",
                  "EGS seri: 1-provider|2-model|3-serial",
                ),
              )}
              <label>
                {t("Invoice types", "أنواع الفواتير", "Fatura türleri")}
                <select name="invoice_type">
                  <option value="1100">
                    {t(
                      "Standard and simplified",
                      "ضريبية ومبسطة",
                      "Standart ve basitleştirilmiş",
                    )}
                  </option>
                  <option value="0100">
                    {t(
                      "Simplified only",
                      "مبسطة فقط",
                      "Yalnızca basitleştirilmiş",
                    )}
                  </option>
                  <option value="1000">
                    {t("Standard only", "ضريبية فقط", "Yalnızca standart")}
                  </option>
                </select>
              </label>
              {field(
                "registered_address",
                t(
                  "Registered business address",
                  "عنوان النشاط المسجل",
                  "Kayıtlı işletme adresi",
                ),
              )}
              {field(
                "business_category",
                t("Business category", "فئة النشاط", "İşletme kategorisi"),
              )}
              {confirm("prepare")}
            </form>
          </details>
          {data.identities.map((i) => (
            <section
              className="m-panel"
              key={i.version}
              style={{ overflowWrap: "anywhere" }}
            >
              <h2>{i.identity.organization}</h2>
              <p>
                {i.identity.common_name} · {i.identity.vat_number}
              </p>
              <p>
                {i.active
                  ? t("Active", "نشطة", "Etkin")
                  : i.fingerprint
                    ? t(
                        "Saved production certificate",
                        "شهادة فعلية محفوظة",
                        "Kaydedilmiş gerçek sertifika",
                      )
                    : t(
                        "Awaiting production certificate",
                        "بانتظار الشهادة الفعلية",
                        "Gerçek sertifika bekleniyor",
                      )}
              </p>
              {!i.fingerprint ? (
                <>
                  <label>
                    {t(
                      "Certificate signing request (public CSR)",
                      "طلب توقيع الشهادة العام",
                      "Sertifika imzalama isteği (açık CSR)",
                    )}
                    <textarea readOnly value={i.csr} rows={8} />
                  </label>
                  <details>
                    <summary>
                      {t(
                        "Import issued production credentials",
                        "استيراد بيانات الاعتماد الفعلية الصادرة",
                        "Verilen gerçek ortam kimlik bilgilerini içe aktar",
                      )}
                    </summary>
                    <form action={action}>
                      <input type="hidden" name="version" value={i.version} />
                      {field(
                        "token",
                        t(
                          "Production certificate token (base64 DER)",
                          "رمز الشهادة الفعلية (base64 DER)",
                          "Gerçek sertifika değeri (base64 DER)",
                        ),
                        { type: "password" },
                      )}
                      {field(
                        "secret",
                        t(
                          "Production CSID secret",
                          "سر معرّف CSID الفعلي",
                          "Gerçek CSID gizli değeri",
                        ),
                        { type: "password" },
                      )}
                      <label>
                        {t(
                          "Issuer chain PEM, nearest issuer first and approved root last",
                          "سلسلة المُصدر بصيغة PEM من الأقرب حتى الجذر المعتمد",
                          "Veren sertifika zinciri PEM; en yakın veren ilk, onaylı kök son",
                        )}
                        <textarea
                          name="chain"
                          required
                          maxLength={80000}
                          rows={6}
                        />
                      </label>
                      {confirm("activate")}
                    </form>
                  </details>
                </>
              ) : (
                <form action={action}>
                  <input type="hidden" name="version" value={i.version} />
                  <h3>
                    {i.active
                      ? t(
                          "Pause invoicing",
                          "إيقاف الفوترة",
                          "Faturalamayı duraklat",
                        )
                      : t(
                          "Activate this saved identity",
                          "تفعيل الهوية المحفوظة",
                          "Bu kayıtlı kimliği etkinleştir",
                        )}
                  </h3>
                  {confirm(i.active ? "pause" : "resume")}
                </form>
              )}
            </section>
          ))}
          <details open={/^sod_[a-f0-9]{64}$/.test(query.source ?? "")}>
            <summary>
              {t(
                "Issue a connected order document",
                "إصدار مستند طلب مرتبط",
                "Bağlanan sipariş belgesini düzenle",
              )}
            </summary>
            <p>
              {t(
                "Issue only once for each source. Credit notes must use the original invoice type and buyer. Unsupported accounting stays blocked; never edit amounts to force issuance.",
                "أصدر مرة واحدة فقط لكل مصدر. يجب أن تطابق الإشعارات الدائنة نوع الفاتورة والمشتري الأصليين. تُحجب القيود غير المدعومة؛ لا تعدّل المبالغ لفرض الإصدار.",
                "Her kaynak için yalnızca bir kez düzenleyin. Alacak notlarında özgün fatura türü ve alıcı kullanılmalıdır. Desteklenmeyen muhasebe engellenir; düzenlemeyi zorlamak için tutarları değiştirmeyin.",
              )}
            </p>
            <form action={action}>
              {field(
                "source_id",
                t(
                  "Connected document reference",
                  "مرجع المستند المرتبط",
                  "Bağlanan belge referansı",
                ),
                {
                  defaultValue: /^sod_[a-f0-9]{64}$/.test(query.source ?? "")
                    ? query.source
                    : undefined,
                  pattern: "sod_[a-f0-9]{64}",
                },
              )}
              <label>
                {t("Invoice type", "نوع الفاتورة", "Fatura türü")}
                <select name="invoice_type">
                  <option value="simplified">
                    {t(
                      "Simplified — retail consumer sale",
                      "مبسطة — بيع للمستهلك",
                      "Basitleştirilmiş — perakende tüketici satışı",
                    )}
                  </option>
                  <option value="standard">
                    {t(
                      "Standard — identified business buyer",
                      "ضريبية — مشترٍ تجاري محدد",
                      "Standart — kimliği belirli işletme alıcısı",
                    )}
                  </option>
                </select>
              </label>
              <details>
                <summary>
                  {t(
                    "Business buyer (required for standard invoices)",
                    "المشتري التجاري (مطلوب للفاتورة الضريبية)",
                    "İşletme alıcısı (standart faturada gerekli)",
                  )}
                </summary>
                {[
                  "name",
                  "vat_number",
                  "commercial_registration",
                  "street",
                  "building",
                  "district",
                  "city",
                  "postal_code",
                  "additional_number",
                ].map((k) =>
                  field(
                    "buyer_" + k,
                    (
                      {
                        name: t(
                          "Registered name",
                          "الاسم المسجل",
                          "Kayıtlı ad",
                        ),
                        vat_number: t(
                          "VAT number",
                          "الرقم الضريبي",
                          "KDV numarası",
                        ),
                        commercial_registration: t(
                          "Commercial registration",
                          "السجل التجاري",
                          "Ticaret sicili",
                        ),
                        street: t("Street", "الشارع", "Sokak"),
                        building: t("Building", "المبنى", "Bina"),
                        district: t("District", "الحي", "Mahalle"),
                        city: t("City", "المدينة", "Şehir"),
                        additional_number: t(
                          "Additional address number",
                          "الرقم الإضافي للعنوان",
                          "Ek adres numarası",
                        ),
                        postal_code: t(
                          "Postal code",
                          "الرمز البريدي",
                          "Posta kodu",
                        ),
                      } as Record<string, string>
                    )[k],
                    { required: false },
                  ),
                )}
              </details>
              {confirm("issue")}
            </form>
          </details>
          <h2>
            {t(
              "Signed and submitted documents",
              "المستندات الموقعة والمرسلة",
              "İmzalanan ve gönderilen belgeler",
            )}
          </h2>
          {!data.invoices.length ? (
            <p>
              {t(
                "No production invoices have been signed yet.",
                "لم تُوقّع فواتير فعلية بعد.",
                "Henüz gerçek fatura imzalanmadı.",
              )}
            </p>
          ) : null}
          {data.invoices.map((i) => (
            <section className="m-panel" key={i.id}>
              <h3>{i.number}</h3>
              <p>
                {(
                  {
                    signed: t(
                      "Signed — not yet submitted",
                      "موقّع — لم يُرسل بعد",
                      "İmzalandı — henüz gönderilmedi",
                    ),
                    reported: t(
                      "Reported to ZATCA",
                      "تم الإبلاغ للهيئة",
                      "ZATCA’ya bildirildi",
                    ),
                    cleared: t(
                      "Cleared by ZATCA",
                      "تم اعتماد الهيئة",
                      "ZATCA tarafından onaylandı",
                    ),
                    rejected: t(
                      "Rejected — operator review required; do not create a replacement blindly",
                      "مرفوض — تلزم مراجعة المسؤول؛ لا تنشئ بديلاً دون مراجعة",
                      "Reddedildi — yönetici incelemesi gerekli; incelemeden yeni belge oluşturmayın",
                    ),
                    authentication_failed: t(
                      "Authority authentication failed — check certificate, then reconcile same document",
                      "فشلت مصادقة الهيئة — افحص الشهادة ثم سوِّ حالة المستند نفسه",
                      "Yetkili sistem kimlik doğrulaması başarısız — sertifikayı kontrol edip aynı belgeyi uzlaştırın",
                    ),
                    unconfirmed: t(
                      "Authority outcome unknown — no automatic retry",
                      "نتيجة الهيئة غير مؤكدة — لا إعادة تلقائية",
                      "Yetkili sistem sonucu belirsiz — otomatik yeniden deneme yok",
                    ),
                  } as Record<string, string>
                )[i.state] ??
                  t("Review required", "تلزم المراجعة", "İnceleme gerekli")}
              </p>
              {i.customer_document_available ? (
                <p>
                  <a
                    href={`/api/merchant/saudi-invoices?invoice=${i.id}&format=xml`}
                  >
                    XML
                  </a>{" "}
                  ·{" "}
                  <a
                    href={`/api/merchant/saudi-invoices?invoice=${i.id}&format=html`}
                  >
                    {t(
                      "Printable copy",
                      "نسخة للطباعة",
                      "Yazdırılabilir kopya",
                    )}
                  </a>
                </p>
              ) : (
                <p>
                  {t(
                    "Customer document withheld until standard clearance succeeds.",
                    "يُحجب مستند العميل حتى اعتماد الفاتورة الضريبية.",
                    "Standart onay tamamlanana kadar müşteri belgesi verilmez.",
                  )}
                </p>
              )}
              {data.submission_enabled &&
              ["signed", "unconfirmed", "authentication_failed"].includes(
                i.state,
              ) ? (
                <form action={action}>
                  <input type="hidden" name="invoice_id" value={i.id} />
                  {confirm(i.state === "signed" ? "submit" : "reconcile")}
                </form>
              ) : null}
            </section>
          ))}
        </>
      )}
      {archive.length ? (
        <section className="m-panel">
          <h2>
            {t(
              "Issued document archive",
              "أرشيف المستندات الصادرة",
              "Düzenlenen belge arşivi",
            )}
          </h2>
          {archive.map((i) => (
            <p key={i.id}>
              {i.number} ·{" "}
              <a
                href={`/api/merchant/saudi-invoices?invoice=${i.id}&format=xml`}
              >
                XML
              </a>{" "}
              ·{" "}
              <a
                href={`/api/merchant/saudi-invoices?invoice=${i.id}&format=html`}
              >
                {t("Printable copy", "نسخة للطباعة", "Yazdırılabilir kopya")}
              </a>
            </p>
          ))}
        </section>
      ) : null}
    </MerchantShell>
  );
}
