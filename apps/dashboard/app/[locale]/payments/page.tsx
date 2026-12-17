import { notFound } from "next/navigation";
import Link from "next/link";
import { isLocale } from "@bubbles/locale";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import { PaymentGatewayGuide } from "../../../components/payment-gateway-guide";
import { MerchantShell } from "../../../components/merchant-shell";

type Setup = {
  nowpayments_configuration?: {
    activation_allowed: boolean;
    verification: string;
    configuration: { name: string; present: boolean }[];
    issues: { code: string; field?: string }[];
  };
  providers: {
    id: string;
    name: string;
    implementation:
      | "native_scaffold"
      | "development_adapter"
      | "transport_scaffold"
      | "planned";
    credentials: { name: string; present: boolean }[];
  }[];
  methods: string[];
};

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ gateway?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const query = await searchParams;
  const selected =
    typeof query.gateway === "string" ? query.gateway : undefined;
  const t = (en: string, ar: string) => (locale === "ar" ? ar : en);
  let data: Setup | undefined;
  try {
    data = await admin<Setup>("/payment-setup");
  } catch {}
  return (
    <MerchantShell locale={locale} active="payments">
      <div className="m-page-heading">
        <div>
          <h1>{t("Payments & invoicing", "المدفوعات والفوترة")}</h1>
          <Link href={`/${locale}/payments/connection`}>
            {t("Merchant connection draft", "مسودة ربط حساب التاجر")}
          </Link>
          <Link href={`/${locale}/payments/completions`}>
            {t("Completion diagnostics", "تشخيص إتمام الطلبات")}
          </Link>
          <Link href={`/${locale}/payments/activity`}>
            {t("View payment activity", "عرض نشاط المدفوعات")}
          </Link>
          <p>
            {t(
              "Choose your gateway below for clear account requirements and next steps. Payment activation is not available in this release; preparing your provider account does not enable checkout.",
              "اختر بوابتك أدناه لعرض متطلبات الحساب والخطوات التالية. تفعيل الدفع غير متاح في هذا الإصدار؛ تجهيز حساب المزود لا يفعّل الدفع في المتجر.",
            )}
          </p>
        </div>
      </div>
      <PaymentGatewayGuide locale={locale} selected={selected} />
      <details>
        <summary>
          {t("Technical integration inventory", "الجرد التقني للتكاملات")}
        </summary>
        <section className="m-panel">
          <h2>{t("Implementation checkpoint", "مرحلة التنفيذ")}</h2>
          <p>
            {t(
              "This inventory does not enable checkout methods. It describes legacy deployment configuration; the separate encrypted merchant draft is not consumed by checkout yet. Neither presence nor saving proves validity, account approval, webhook delivery or region assignment.",
              "هذا الجرد لا يفعّل طرق الدفع ويعرض إعداد النشر الحالي. مسودة التاجر المشفّرة منفصلة ولا يستخدمها إتمام الدفع بعد؛ وجود البيانات أو حفظها لا يثبت صحتها أو اعتماد الحساب أو وصول الإشعارات أو ربط المناطق.",
            )}
          </p>
        </section>
        {!data ? (
          <p role="alert">
            {t(
              "Payment setup could not be loaded. Reload to retry.",
              "تعذّر تحميل إعدادات الدفع. أعد المحاولة.",
            )}
          </p>
        ) : (
          <>
            {data.nowpayments_configuration && (
              <section className="m-panel">
                <h2>
                  {t(
                    "NOWPayments configuration audit",
                    "تدقيق إعداد NOWPayments",
                  )}
                </h2>
                <p>
                  {t(
                    "Read-only syntax/presence checks, not launch approval. Blank optional configuration is expected while payments are disabled. No keys are needed now.",
                    "فحص صياغة ووجود للقراءة فقط، وليس موافقة تشغيل. يُتوقع ترك الإعداد الاختياري فارغاً ما دام الدفع معطلاً. لا نحتاج مفاتيح الآن.",
                  )}
                </p>
                <p>
                  {t(
                    "Activation blocked by this release; runtime verification pending.",
                    "التفعيل محظور في هذا الإصدار؛ التحقق التشغيلي معلّق.",
                  )}
                </p>
                <ul>
                  {data.nowpayments_configuration.configuration.map((field) => (
                    <li key={field.name}>
                      <code>{field.name}</code> —{" "}
                      {field.present
                        ? t("Present (unverified)", "موجود (غير متحقق منه)")
                        : t("Not configured", "غير مُعدّ")}
                    </li>
                  ))}
                </ul>
                <h3>{t("Configuration findings", "ملاحظات الإعداد")}</h3>
                <ul>
                  {data.nowpayments_configuration.issues.map((issue, index) => (
                    <li key={index}>
                      {{
                        missing: t("Not configured", "غير مُعدّ"),
                        invalid_boolean: t(
                          "Invalid boolean flag",
                          "قيمة تفعيل غير صالحة",
                        ),
                        secrets_not_independent: t(
                          "Secrets must be independent",
                          "يجب فصل الأسرار",
                        ),
                        secret_too_short: t(
                          "Secret length insufficient",
                          "طول السر غير كافٍ",
                        ),
                        blocked_shipping_country: t(
                          "Blocked shipping country",
                          "بلد شحن محظور",
                        ),
                        invalid_fixed_destination: t(
                          "Invalid fixed HTTPS destination",
                          "وجهة HTTPS الثابتة غير صالحة",
                        ),
                        source_release_gate_closed: t(
                          "Source release gate closed",
                          "بوابة الإصدار البرمجية مغلقة",
                        ),
                        unsupported_fiat_precision: t(
                          "Unsupported fiat precision",
                          "دقة العملة غير مدعومة",
                        ),
                        public_payment_configuration: t(
                          "Public payment configuration prohibited",
                          "إعداد الدفع العام محظور",
                        ),
                      }[issue.code] ||
                        t(
                          "Invalid configuration — deployment review required",
                          "إعداد غير صالح — مراجعة النشر مطلوبة",
                        )}
                      {issue.field && (
                        <>
                          {" "}
                          — <code>{issue.field}</code>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {data.providers
              .filter((provider) =>
                ["stripe", "iyzico", "moyasar", "nowpayments"].includes(
                  provider.id,
                ),
              )
              .map((provider) => (
                <section className="m-panel" key={provider.id}>
                  <h2 dir="ltr">{provider.name}</h2>
                  <p>
                    {provider.implementation === "native_scaffold"
                      ? t(
                          "Native Medusa registration scaffold — checkout integration and verification pending.",
                          "تهيئة أولية عبر Medusa — تكامل إتمام الشراء والتحقق لم يكتملَا.",
                        )
                      : provider.implementation === "development_adapter"
                        ? t(
                            "Development adapter — not registered; checkout remains disabled pending deployment acceptance.",
                            "محوّل قيد التطوير — غير مسجل؛ الدفع معطل بانتظار قبول النشر.",
                          )
                        : provider.implementation === "transport_scaffold"
                          ? t(
                              "API groundwork only — crypto is disabled; checkout and verification pending.",
                              "تهيئة أولية لواجهة API فقط — الدفع بالعملات المشفرة معطل؛ إتمام الشراء والتحقق قيد التنفيذ.",
                            )
                          : t(
                              "Adapter planned — not implemented or activated.",
                              "المحوّل مخطط له — غير منفذ وغير مفعّل.",
                            )}
                  </p>
                  <ul>
                    {provider.credentials.map((credential) => (
                      <li key={credential.name}>
                        <code dir="ltr" style={{ overflowWrap: "anywhere" }}>
                          {credential.name}
                        </code>
                        {" — "}
                        {credential.present
                          ? t(
                              "Present in server environment; unverified",
                              "موجود في بيئة الخادم؛ غير متحقق منه",
                            )
                          : t("Not configured", "غير مهيأ")}
                      </li>
                    ))}
                  </ul>
                  <p>
                    {t(
                      "Initial environment checklist only; provider-specific onboarding may require additional settings. No live requests made.",
                      "قائمة أولية للبيئة فقط؛ قد يتطلب إعداد المزود بيانات إضافية. لم تُرسل طلبات فعلية.",
                    )}
                  </p>
                </section>
              ))}
            <section className="m-panel">
              <h2>{t("Payment methods", "طرق الدفع")}</h2>
              <p dir="ltr">{data.methods.join(" · ")}</p>
              <p>
                {t(
                  "Provider mapping and merchant eligibility are pending. Apple Pay may require domain verification. No method is promised for every provider, country or currency.",
                  "ربط الطرق بالمزودين وأهلية التاجر قيد التحقق. قد تتطلب Apple Pay توثيق النطاق. لا نضمن كل طريقة لدى جميع المزودين أو البلدان أو العملات.",
                )}
              </p>
            </section>
          </>
        )}
      </details>
      <section className="m-panel">
        <h2>
          {t("Crypto with NOWPayments", "العملات المشفرة عبر NOWPayments")}
        </h2>
        <p>
          {t(
            "Optional and disabled by default. Connect your own merchant account and payout settings; funds do not pass through an agency account. No local blockchain node or wallet operator is required.",
            "اختياري ومعطل افتراضيًا. استخدم حساب التاجر وإعدادات الاستلام الخاصة بك؛ لا تمر الأموال عبر حساب الوكالة. لا يلزم تشغيل عقدة بلوكتشين أو مشغّل محفظة محليًا.",
          )}
        </p>
        <ol>
          <li>
            {t(
              "Confirm that your business country, activity and requested payment networks are permitted by the provider and applicable law. No launch country is pre-approved here.",
              "تحقق من سماح المزود والقانون ببلد تسجيل النشاط ونوعه وشبكات الدفع المطلوبة. لا تعني قائمة أسواق الإطلاق اعتماد أي بلد.",
            )}
          </li>
          <li>
            <a
              href="https://account.nowpayments.io/create-account?link_id=4209355099"
              target="_blank"
              rel="noopener noreferrer sponsored"
              referrerPolicy="no-referrer"
            >
              {t(
                "Create a NOWPayments account (referral link)",
                "إنشاء حساب NOWPayments (رابط إحالة)",
              )}
            </a>
            {" — "}
            {t(
              "Our agency may receive a referral benefit. Already have an account? Use that account; a new signup is not required.",
              "قد تحصل وكالتنا على منفعة إحالة. لديك حساب بالفعل؟ استخدمه؛ لا يلزم إنشاء حساب جديد.",
            )}
          </li>
          <li>
            {t(
              "Complete provider onboarding and verify your own payout configuration. Do not share wallet seed phrases, private keys, passwords or API keys in chat.",
              "أكمل إجراءات المزود وتحقق من إعدادات الاستلام الخاصة بك. لا تشارك عبارات استرداد المحفظة أو مفاتيحها الخاصة أو كلمات المرور أو مفاتيح API في المحادثة.",
            )}
          </li>
          <li>
            {t(
              "When deployment integration is ready, configure API and IPN secrets securely server-side, verify the exact asset/network pairs and finish payment testing before activation. Credential editing and connection are not available on this screen yet.",
              "عند جاهزية التكامل للنشر، اضبط أسرار API وIPN بأمان على الخادم وتحقق من كل عملة وشبكتها وأكمل الاختبارات قبل التفعيل. تعديل بيانات الربط والاتصال غير متاحين في هذه الشاشة بعد.",
            )}
          </li>
        </ol>
        <p>
          {t(
            "Bitcoin/Lightning and USDC/USDT are requested options, not a verified capability list. Availability, custody, settlement and refund terms require confirmation. Türkiye crypto activation remains blocked pending qualified legal confirmation.",
            "بيتكوين وLightning وUSDC وUSDT خيارات مطلوبة وليست قائمة إمكانات متحققًا منها. يلزم تأكيد التوافر والحفظ والتسوية والاسترداد. يظل تفعيل الدفع المشفر في تركيا محظورًا لحين تأكيد قانوني مؤهل.",
          )}
        </p>
      </section>
      <section className="m-panel">
        <h2>
          {t("ZATCA & VAT", "الزكاة والضريبة والجمارك وضريبة القيمة المضافة")}
        </h2>
        <p>
          {t(
            "ZATCA currently has draft-record storage only. Compliant XML, signing, QR, reporting/clearance and credit notes are not implemented. Do not issue legal invoices from it.",
            "المتاح حاليًا تخزين مسودات فقط. لم تُنفذ ملفات XML المتوافقة أو التوقيع أو رمز QR أو الإبلاغ والتخليص أو الإشعارات الدائنة. لا تستخدمه لإصدار فواتير قانونية.",
          )}
        </p>
        <Link href={`/${locale}/commerce`}>
          {t(
            "Manage optional VAT in Markets & tax",
            "إدارة الضريبة الاختيارية في الأسواق والضرائب",
          )}
        </Link>
        <p>
          {t(
            "Tax calculation is separate from ZATCA compliance and requires merchant/accountant approval.",
            "احتساب الضريبة منفصل عن الامتثال للفوترة الإلكترونية ويتطلب موافقة التاجر أو المحاسب.",
          )}
        </p>
      </section>
    </MerchantShell>
  );
}
