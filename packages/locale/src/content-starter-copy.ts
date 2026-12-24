// Exact historical starter strings only. Never scan or rewrite merchant prose.
export type StarterCopyUpdate = {
  field: string;
  language: "en" | "ar";
  label: readonly [string, string, string];
  previous: string;
  replacement: string;
};
const pairs: {
  field: string;
  label: readonly [string, string, string];
  en: readonly [string, string];
  ar: readonly [string, string];
}[] = [
  {
    field: "footer_note",
    label: ["Footer note", "ملاحظة التذييل", "Alt bilgi notu"],
    en: ["Development template", ""],
    ar: ["قالب تطويري", ""],
  },
  {
    field: "products_body",
    label: [
      "Product collection description",
      "وصف مجموعة المنتجات",
      "Ürün koleksiyonu açıklaması",
    ],
    en: [
      "Explore bubbles products from the development catalog. Product details and prices come from Medusa.",
      "Explore our products and find your favourites.",
    ],
    ar: [
      "استكشف منتجات bubbles من كتالوج التطوير. التفاصيل والأسعار من Medusa.",
      "استكشف منتجاتنا واختر ما يناسبك.",
    ],
  },
  {
    field: "why_body",
    label: [
      "Why shop with us description",
      "وصف لماذا تختارنا",
      "Neden bizi seçmelisiniz açıklaması",
    ],
    en: [
      "A quiet place to find your everyday collection. We are building the bubbles experience, from choosing a product to delivery.",
      "Explore the collection and find the details that suit your daily routine.",
    ],
    ar: [
      "مساحة هادئة لاكتشاف مجموعتك اليومية. نجهّز تجربة bubbles، من اختيار المنتج إلى التوصيل.",
      "استكشف المجموعة واختر التفاصيل التي تناسب روتينك اليومي.",
    ],
  },
  {
    field: "about_title",
    label: ["About us heading", "عنوان من نحن", "Hakkımızda başlığı"],
    en: ["Our story is taking shape", "About bubbles"],
    ar: ["قصّتنا قيد الكتابة", "عن bubbles"],
  },
  {
    field: "about_body",
    label: ["About us description", "وصف من نحن", "Hakkımızda açıklaması"],
    en: [
      "We are preparing bubbles. The approved brand story and real team will be added here, rather than presenting fictional staff.",
      "Discover the bubbles collection and explore the products, details and options available in our shop.",
    ],
    ar: [
      "نعمل على تجهيز bubbles. تُضاف قصة العلامة وأعضاء الفريق بعد اعتماد المحتوى، بدل عرض أشخاص وهميين.",
      "تعرّف على مجموعة bubbles واستكشف المنتجات والتفاصيل والخيارات المتاحة في متجرنا.",
    ],
  },
  {
    field: "feature_2_body",
    label: [
      "Easy to shop benefit",
      "ميزة التسوق بسهولة",
      "Kolay alışveriş avantajı",
    ],
    en: [
      "A connected catalog and a cart that stays with your visit.",
      "Browse products and review your choices in the cart.",
    ],
    ar: [
      "كتالوج متصل وسلة تُحفظ أثناء زيارتك.",
      "تصفّح المنتجات وراجع اختياراتك في السلّة.",
    ],
  },
  {
    field: "feature_3_body",
    label: ["Contact benefit", "ميزة التواصل", "İletişim avantajı"],
    en: [
      "Contact details will be published when support is ready.",
      "See our contact page for the store’s contact details.",
    ],
    ar: [
      "أرسل استفسارك عبر صفحة التواصل عند تفعيل الخدمة.",
      "راجع صفحة التواصل للاطلاع على بيانات الاتصال بالمتجر.",
    ],
  },
  {
    field: "feature_4_body",
    label: ["Returns benefit", "ميزة الإرجاع", "İade avantajı"],
    en: [
      "The approved returns policy will be added before launch.",
      "Read the returns policy before placing your order.",
    ],
    ar: [
      "تُضاف السياسة المعتمدة قبل افتتاح المتجر.",
      "اقرأ سياسة الإرجاع قبل تقديم طلبك.",
    ],
  },
];
export const starterCopyUpdates: readonly StarterCopyUpdate[] = pairs.flatMap(
  (pair) =>
    (["en", "ar"] as const).map((language) => ({
      field: `${pair.field}_${language}`,
      language,
      label: pair.label,
      previous: pair[language][0],
      replacement: pair[language][1],
    })),
);
export function starterCopySuggestions(
  values: Readonly<Record<string, string>>,
) {
  return starterCopyUpdates.filter(
    (update) => values[update.field] === update.previous,
  );
}
export function starterCopyReplacement(
  field: string,
  current: string,
): string | undefined {
  return starterCopyUpdates.find(
    (update) => update.field === field && update.previous === current,
  )?.replacement;
}
