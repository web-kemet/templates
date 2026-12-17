import Link from "next/link";
import { gatewayGuides, gatewayGuide } from "../lib/payment-gateways";

/** Selection is navigation only, never proof of connection or a checkout activation. */
export function PaymentGatewayGuide({
  locale,
  selected,
}: {
  locale: "en" | "ar";
  selected?: string;
}) {
  const t = (en: string, ar: string) => (locale === "ar" ? ar : en);
  const guide = gatewayGuide(selected);
  return (
    <section className="m-panel" aria-labelledby="gateway-heading">
      <h2 id="gateway-heading">
        {t("Choose your payment gateway", "اختر بوابة الدفع")}
      </h2>
      <p>
        {t(
          "Connect the account your business already uses. You do not need to open an account with every provider. Selecting a guide does not connect an account or enable checkout.",
          "اربط الحساب الذي يستخدمه نشاطك بالفعل. لا تحتاج إلى فتح حساب لدى كل مزود. اختيار الدليل لا يربط حساباً ولا يفعّل الدفع.",
        )}
      </p>
      <nav
        aria-label={t("Gateway setup guides", "أدلة إعداد البوابات")}
        style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}
      >
        {gatewayGuides.map((item) => (
          <Link
            key={item.id}
            href={`/${locale}/payments?gateway=${item.id}#gateway-steps`}
            aria-current={guide?.id === item.id ? "page" : undefined}
          >
            {item.name}
            {guide?.id === item.id
              ? t(" — selected guide", " — الدليل المحدد")
              : ""}
          </Link>
        ))}
      </nav>
      {selected && !guide && (
        <p role="alert">
          {t(
            "Unknown gateway. Choose one of the supported guides above.",
            "بوابة غير معروفة. اختر أحد الأدلة أعلاه.",
          )}
        </p>
      )}
      {guide ? (
        <div id="gateway-steps" style={{ scrollMarginTop: "2rem" }}>
          <h3>
            {guide.name} —{" "}
            {t("your setup checklist", "قائمة الإعداد الخاصة بك")}
          </h3>
          <p role="status">
            {t(
              "Current release: setup guidance only. Live activation is not available yet. You can prepare your provider account and use the separate encrypted draft form where available; no keys are entered on this guide.",
              "الإصدار الحالي: إرشادات إعداد فقط. التفعيل الفعلي غير متاح بعد. يمكنك تجهيز حساب المزود واستخدام نموذج المسودة المشفّرة المنفصل عند توفره؛ لا تُدخل مفاتيح في هذا الدليل.",
            )}
          </p>
          <p>
            <Link
              href={
                guide.id === "nowpayments"
                  ? `/${locale}/payments/connection`
                  : `/${locale}/payments/setup/${guide.id}?environment=test`
              }
            >
              {t(
                "Open secure credential draft",
                "فتح مسودة بيانات الربط الآمنة",
              )}
            </Link>
          </p>
          <ol>
            <li>
              <h4>
                {t("1. Prepare your merchant account", "١. جهّز حساب التاجر")}
              </h4>
              <p>{guide.account[locale]}</p>
              <a
                href={guide.dashboard}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
              >
                {t(
                  `Open ${guide.name} dashboard (new tab)`,
                  `افتح لوحة ${guide.name} (علامة تبويب جديدة)`,
                )}
              </a>
              <p>
                {t(
                  "Next: finish any identity or business approval requested there, then return to this guide.",
                  "التالي: أكمل اعتماد الهوية أو النشاط المطلوب هناك، ثم عد إلى هذا الدليل.",
                )}
              </p>
            </li>
            <li>
              <h4>
                {t(
                  "2. Prepare credentials securely",
                  "٢. جهّز بيانات الربط بأمان",
                )}
              </h4>
              <p>{guide.credentials[locale]}</p>
              <p>
                {t(
                  "Keep credentials in your password manager; enter them only in the separate secure credential draft form. Do not send secrets in chat, screenshots, support tickets or URLs. Provider keys are not entered into this read-only guide.",
                  "احتفظ بالبيانات في مدير كلمات المرور وأدخلها فقط في نموذج المسودة الآمن المنفصل. لا ترسل الأسرار في المحادثات أو الصور أو تذاكر الدعم أو الروابط. هذا الدليل للقراءة فقط ولا يستقبل مفاتيح المزود.",
                )}
              </p>
            </li>
            <li>
              <h4>
                {t(
                  "3. Enable eligible methods with your provider",
                  "٣. فعّل الطرق المؤهلة لدى المزود",
                )}
              </h4>
              <p>{guide.methods[locale]}</p>
              <p>
                {t(
                  "Your responsibility: account approval and any requested domain verification. Our responsibility: the supported checkout integration and clear configuration instructions. If a method is missing, check provider approval, currency and domain settings first; availability can also depend on the shopper's device/browser.",
                  "مسؤوليتك: اعتماد الحساب وتوثيق النطاق المطلوب. مسؤوليتنا: تكامل الدفع المدعوم وإرشادات الإعداد الواضحة. إذا غابت طريقة دفع فتحقق أولاً من اعتماد المزود والعملة والنطاق؛ وقد يعتمد ظهورها على جهاز المشتري ومتصفحه.",
                )}
              </p>
            </li>
            <li>
              <h4>
                {t(
                  "4. Configure callbacks and verify a test checkout",
                  "٤. اضبط الإشعارات وتحقق من عملية دفع تجريبية",
                )}
              </h4>
              <p>{guide.testing[locale]}</p>
              <p>
                {t(
                  "This installation must provide its exact callback/webhook URL before you register it with the provider. Do not guess a URL. Saving keys alone will not mean checkout or webhook delivery has been verified.",
                  "يجب أن يوفر هذا المتجر رابط العودة وإشعارات الويب الدقيق قبل تسجيله لدى المزود. لا تخمّن الرابط. حفظ المفاتيح وحده لا يعني التحقق من الدفع أو وصول الإشعارات.",
                )}
              </p>
              <a
                href={guide.documentation}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
              >
                {t(
                  "Open provider developer guide (new tab)",
                  "افتح دليل المطور لدى المزود (علامة تبويب جديدة)",
                )}
              </a>
            </li>
            <li>
              <h4>
                {t(
                  "5. Enable only after verification",
                  "٥. فعّل بعد التحقق فقط",
                )}
              </h4>
              <p>
                {t(
                  "Live activation is currently unavailable in this release. When supported, activation must follow successful integration checks and selection of supported store regions/currencies. Opening a provider account does not activate this store. Your funds remain with your own provider account.",
                  "التفعيل الفعلي غير متاح في هذا الإصدار. عند دعمه، يتطلب نجاح فحوص التكامل واختيار مناطق المتجر وعملاته المدعومة. فتح حساب لدى المزود لا يفعّل الدفع في المتجر. تبقى أموالك لدى حسابك الخاص بالمزود.",
                )}
              </p>
              <button
                type="button"
                disabled
                aria-describedby="activation-unavailable"
              >
                {t(
                  "Enable checkout — not available yet",
                  "تفعيل الدفع — غير متاح بعد",
                )}
              </button>
              <p id="activation-unavailable">
                {t(
                  "No payment settings have been changed by choosing this guide.",
                  "اختيار هذا الدليل لم يغيّر أي إعدادات للدفع.",
                )}
              </p>
            </li>
          </ol>
          <Link href={`/${locale}/payments#gateway-heading`}>
            {t("Back to gateway selection", "العودة إلى اختيار البوابة")}
          </Link>
        </div>
      ) : (
        <p>
          {t(
            "Next step: choose a gateway above to see the account requirements, secure credential checklist and provider links.",
            "الخطوة التالية: اختر بوابة أعلاه لعرض متطلبات الحساب وقائمة بيانات الربط الآمن وروابط المزود.",
          )}
        </p>
      )}
    </section>
  );
}
