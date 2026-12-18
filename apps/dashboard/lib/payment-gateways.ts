/** Fixed public onboarding metadata only. Never contains credentials or activation state. */
export type GatewayId = "stripe" | "iyzico" | "moyasar" | "nowpayments";
type Text = { en: string; ar: string; tr: string };
export type GatewayGuide = {
  id: GatewayId;
  name: string;
  dashboard: string;
  documentation: string;
  credentials: Text;
  account: Text;
  methods: Text;
  testing: Text;
};
export const gatewayGuides: readonly GatewayGuide[] = [
  {
    id: "stripe",
    name: "Stripe",
    dashboard: "https://dashboard.stripe.com/",
    documentation: "https://docs.stripe.com/payments",
    account: {
      en: "Use your own Stripe account. Complete business verification and check that Stripe supports your registered business country and settlement currency.",
      ar: "استخدم حساب Stripe الخاص بك. أكمل التحقق من النشاط وتأكد من دعم بلد تسجيله وعملة التسوية.",
      tr: "Kendi Stripe hesabınızı kullanın. İşletme doğrulamasını tamamlayın; kayıtlı ülkenizin ve mutabakat para biriminizin desteklendiğini kontrol edin.",
    },
    credentials: {
      en: "API secret key, publishable key and webhook signing secret. Keep test and live credentials separate. Never provide your Stripe password.",
      ar: "المفتاح السري لواجهة API والمفتاح القابل للنشر وسر توقيع إشعارات الويب. افصل بيانات الاختبار عن التشغيل الفعلي. لا تقدم كلمة مرور Stripe.",
      tr: "Gizli API anahtarı, yayımlanabilir anahtar ve webhook imzalama sırrı. Test ve canlı bilgileri ayrı tutun. Stripe parolanızı vermeyin.",
    },
    methods: {
      en: "Manage payment methods in Stripe. Wallets such as Apple Pay and Google Pay depend on your account, supported integration, domain setup and shopper device. Complete any domain registration Stripe requests.",
      ar: "أدر طرق الدفع في Stripe. تعتمد محافظ Apple Pay وGoogle Pay على حسابك والتكامل المدعوم وإعداد النطاق وجهاز المشتري. أكمل تسجيل النطاق إذا طلبه Stripe.",
      tr: "Ödeme yöntemlerini Stripe'ta yönetin. Apple Pay/Google Pay hesabınıza, desteklenen entegrasyona, alan adına ve alıcı cihazına bağlıdır. Stripe'ın istediği alan adı kaydını tamamlayın.",
    },
    testing: {
      en: "Use Stripe test mode or a sandbox to verify a successful payment, declined payment and authentication/redirect return before live activation.",
      ar: "استخدم وضع الاختبار أو البيئة التجريبية للتحقق من نجاح الدفع ورفضه والعودة بعد المصادقة قبل التفعيل الفعلي.",
      tr: "Canlı etkinleştirmeden önce Stripe test modu veya deneme ortamında başarılı/reddedilen ödeme ve kimlik doğrulama/yönlendirme dönüşünü doğrulayın.",
    },
  },
  {
    id: "iyzico",
    name: "iyzico",
    dashboard: "https://merchant.iyzipay.com/",
    documentation:
      "https://docs.iyzico.com/en/getting-started/preliminaries/sandbox",
    account: {
      en: "Use your own iyzico merchant account. Complete iyzico's business approval and confirm your supported currencies and payment products. A sandbox account is separate from live approval.",
      ar: "استخدم حساب التاجر الخاص بك في iyzico. أكمل اعتماد النشاط وتحقق من العملات ومنتجات الدفع المدعومة. الحساب التجريبي منفصل عن اعتماد التشغيل الفعلي.",
      tr: "Kendi iyzico satıcı hesabınızı kullanın. İşletme onayını tamamlayıp desteklenen para birimi ve ödeme ürünlerini doğrulayın. Test hesabı canlı onaydan ayrıdır.",
    },
    credentials: {
      en: "API Key and Secret Key. In the documented sandbox: Settings → Merchant Settings → API Keys. Use the matching environment; do not mix sandbox and live keys.",
      ar: "مفتاح API والمفتاح السري. في البيئة التجريبية الموثقة: الإعدادات ← إعدادات التاجر ← مفاتيح API. استخدم البيئة المطابقة ولا تخلط مفاتيح الاختبار والتشغيل الفعلي.",
      tr: "API Key ve Secret Key. Belgelenen test ortamında: Settings → Merchant Settings → API Keys. Eşleşen ortamı kullanın; test ve canlı anahtarları karıştırmayın.",
    },
    methods: {
      en: "Use iyzico's supported Checkout Form experience. Ask iyzico to enable the payment products and installments your account is eligible for. Do not assume that another gateway's wallets are supported here.",
      ar: "استخدم تجربة نموذج الدفع المدعومة من iyzico. اطلب تفعيل منتجات الدفع والتقسيط التي يحق لحسابك استخدامها. لا تفترض دعم محافظ مزود آخر هنا.",
      tr: "iyzico'nun desteklenen Checkout Form deneyimini kullanın. Hesabınızın uygun olduğu ödeme ürünleri ve taksitler için iyzico'ya başvurun. Başka ağ geçidinin cüzdanlarını varsaymayın.",
    },
    testing: {
      en: "Create a sandbox account using the official guide. Verify Checkout Form, 3D Secure return, failure and cancellation before requesting live activation.",
      ar: "أنشئ حساباً تجريبياً باستخدام الدليل الرسمي. تحقق من نموذج الدفع والعودة بعد 3D Secure والفشل والإلغاء قبل طلب التفعيل الفعلي.",
      tr: "Resmî kılavuzla test hesabı oluşturun. Canlı etkinleştirmeden önce Checkout Form, 3D Secure dönüşü, hata ve iptali doğrulayın.",
    },
  },
  {
    id: "moyasar",
    name: "Moyasar",
    dashboard: "https://dashboard.moyasar.com/",
    documentation: "https://docs.moyasar.com/",
    account: {
      en: "Use your own Moyasar account and complete merchant onboarding. Confirm the payment methods, business country and settlement arrangements approved for your account.",
      ar: "استخدم حساب Moyasar الخاص بك وأكمل إجراءات التاجر. تحقق من طرق الدفع وبلد النشاط وترتيبات التسوية المعتمدة لحسابك.",
      tr: "Kendi Moyasar hesabınızı kullanıp satıcı katılımını tamamlayın. Onaylı ödeme yöntemlerini, işletme ülkesini ve mutabakat düzenini doğrulayın.",
    },
    credentials: {
      en: "Secret key, publishable key and a separate webhook secret. Obtain matching test or live keys from your provider dashboard. Never share your account password.",
      ar: "المفتاح السري والمفتاح القابل للنشر وسر منفصل لإشعارات الويب. احصل على مفاتيح اختبار أو تشغيل فعلي متطابقة من لوحة المزود. لا تشارك كلمة مرور الحساب.",
      tr: "Gizli anahtar, yayımlanabilir anahtar ve ayrı webhook sırrı. Sağlayıcı panelinden eşleşen test veya canlı anahtarları alın. Hesap parolanızı paylaşmayın.",
    },
    methods: {
      en: "Enable eligible methods with Moyasar, such as mada, Apple Pay or STC Pay. Complete any Apple Pay/domain or account approval steps Moyasar requests; connecting the account alone does not guarantee every method.",
      ar: "فعّل الطرق المؤهلة لدى Moyasar مثل مدى وApple Pay وSTC Pay. أكمل متطلبات Apple Pay أو النطاق أو اعتماد الحساب التي يطلبها المزود؛ ربط الحساب وحده لا يضمن جميع الطرق.",
      tr: "Moyasar'da mada, Apple Pay veya STC Pay gibi uygun yöntemleri açın. İstenen Apple Pay/alan adı/hesap onaylarını tamamlayın; yalnızca hesap bağlamak tüm yöntemleri garanti etmez.",
    },
    testing: {
      en: "Use provider-supported test credentials and test scenarios. Verify payment, authentication return and webhook delivery before live activation.",
      ar: "استخدم بيانات وسيناريوهات الاختبار المدعومة من المزود. تحقق من الدفع والعودة بعد المصادقة ووصول إشعارات الويب قبل التفعيل الفعلي.",
      tr: "Sağlayıcının desteklediği test bilgilerini ve senaryolarını kullanın. Canlı etkinleştirmeden önce ödeme, kimlik doğrulama dönüşü ve webhook teslimini doğrulayın.",
    },
  },
  {
    id: "nowpayments",
    name: "NOWPayments",
    dashboard: "https://account.nowpayments.io/",
    documentation: "https://github.com/NowPaymentsIO/nowpayments-api-js",
    account: {
      en: "Use your own NOWPayments account and payout settings. Confirm that crypto payments are permitted for your business and country; no country or asset is approved by this screen.",
      ar: "استخدم حساب NOWPayments وإعدادات الاستلام الخاصة بك. تحقق من السماح بالدفع المشفر لنشاطك وبلدك؛ هذه الشاشة لا تعتمد أي بلد أو أصل.",
      tr: "Kendi NOWPayments hesabınızı ve ödeme alma ayarlarınızı kullanın. İşletmeniz ve ülkeniz için kriptoya izin verildiğini doğrulayın; bu ekran ülke veya varlık onaylamaz.",
    },
    credentials: {
      en: "API key and a separate IPN secret. Never provide a wallet seed phrase, wallet private key or account password.",
      ar: "مفتاح API وسر IPN منفصل. لا تقدم عبارة استرداد المحفظة أو مفتاحها الخاص أو كلمة مرور الحساب.",
      tr: "API anahtarı ve ayrı IPN sırrı. Cüzdan kurtarma kelimelerini, özel anahtarı veya hesap parolasını vermeyin.",
    },
    methods: {
      en: "Choose provider-supported assets and exact networks, then verify payout settings. Crypto payments are not card wallets. Türkiye crypto activation remains blocked pending qualified legal confirmation.",
      ar: "اختر الأصول المدعومة وشبكاتها الدقيقة ثم تحقق من إعدادات الاستلام. الدفع المشفر ليس محافظ بطاقات. يظل التفعيل في تركيا محظوراً لحين تأكيد قانوني مؤهل.",
      tr: "Desteklenen varlıkları ve kesin ağları seçip ödeme alma ayarlarını doğrulayın. Kripto ödemeler kart cüzdanı değildir. Türkiye etkinleştirmesi yetkili hukuki onaya kadar engellidir.",
    },
    testing: {
      en: "Follow the provider's currently supported testing route. A Stripe-style test mode is not assumed. Late, partial and uncertain payments need verification before live activation.",
      ar: "اتبع مسار الاختبار المدعوم حالياً لدى المزود. لا نفترض وجود وضع مماثل لاختبار Stripe. يجب التحقق من المدفوعات المتأخرة والجزئية وغير المحسومة قبل التفعيل الفعلي.",
      tr: "Sağlayıcının güncel test yolunu izleyin. Stripe benzeri test modu varsayılmaz. Gecikmiş, kısmi ve belirsiz ödemeler canlı etkinleştirmeden önce doğrulanmalıdır.",
    },
  },
];
export function gatewayGuide(id: unknown): GatewayGuide | undefined {
  return typeof id === "string"
    ? gatewayGuides.find((gateway) => gateway.id === id)
    : undefined;
}
