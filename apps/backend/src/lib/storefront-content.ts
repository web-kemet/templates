import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { brandRecord, brandRevision } from "./brand-settings";
import type { MedusaContainer } from "@medusajs/framework/types";
export const contentDefaults: Record<string, string> = {
  home_title_en: "Simple moments.\nA better everyday.",
  home_title_ar: "لحظات بسيطة.\nروتين أجمل.",
  hero_description_en:
    "The bubbles collection for your daily routine. Explore the soap catalog and find your everyday bar.",
  hero_description_ar:
    "مجموعة bubbles لروتينك اليومي. استكشف كتالوج الصابون وابدأ باختيار ما يناسبك.",
  primary_cta_en: "Shop now",
  primary_cta_ar: "تسوّق الآن",
  secondary_cta_en: "Explore",
  secondary_cta_ar: "استكشف",
  navigation: "home,shop,about,blog,contact",
  privacy_en: "",
  privacy_ar: "",
  terms_en: "",
  terms_ar: "",
  shipping_en: "",
  shipping_ar: "",
  returns_en: "",
  returns_ar: "",
  seo_description_en: "",
  seo_description_ar: "",
};
Object.assign(contentDefaults, {
  home_sections: "products,why,help,popular,showcase,journal",
  featured_handles: "",
  footer_links_1: "shop,about",
  footer_links_2: "blog,contact",
  footer_links_3: "shop,cart,checkout",
  footer_note_en: "Development template",
  footer_note_ar: "قالب تطويري",
  products_title_en: "Simple details.\nEveryday moments.",
  products_title_ar: "تفاصيل بسيطة.\nلحظات كل يوم.",
  products_body_en:
    "Explore bubbles products from the development catalog. Product details and prices come from Medusa.",
  products_body_ar:
    "استكشف منتجات bubbles من كتالوج التطوير. التفاصيل والأسعار من Medusa.",
  why_title_en: "The everyday, made simpler",
  why_title_ar: "كل ما تحتاجه، ببساطة",
  why_body_en:
    "A quiet place to find your everyday collection. We are building the bubbles experience, from choosing a product to delivery.",
  why_body_ar:
    "مساحة هادئة لاكتشاف مجموعتك اليومية. نجهّز تجربة bubbles، من اختيار المنتج إلى التوصيل.",
  why_image: "/bubbles/basket.webp",
  why_alt_en: "bubbles soaps on white towels in a woven basket",
  why_alt_ar: "مجموعة صابون bubbles فوق مناشف بيضاء في سلّة",
  help_title_en: "A little space for a better everyday",
  help_title_ar: "مكان صغير لروتين أجمل",
  help_body_en:
    "Colors and details from the bubbles collection, with a little space in your everyday routine. Explore the products and find your bar.",
  help_body_ar:
    "ألوان وتفاصيل من مجموعة bubbles، لمساحة صغيرة في روتينك اليومي. استكشف المنتجات واختر ما يناسبك.",
  help_image: "/bubbles/basket.webp",
  help_alt_en: "bubbles collection in a towel basket",
  help_alt_ar: "مجموعة bubbles في سلّة المناشف",
  help_image_2: "/bubbles/aloe-vera.webp",
  help_image_3: "/bubbles/lavender.webp",
  help_points_en:
    "Explore the collection\nChoose your size\nReview your cart\nSelect your delivery",
  help_points_ar:
    "استكشف المجموعة\nاختر الحجم المناسب\nراجع سلّتك\nاختر طريقة التوصيل",
  about_title_en: "Our story is taking shape",
  about_title_ar: "قصّتنا قيد الكتابة",
  about_body_en:
    "We are preparing bubbles. The approved brand story and real team will be added here, rather than presenting fictional staff.",
  about_body_ar:
    "نعمل على تجهيز bubbles. تُضاف قصة العلامة وأعضاء الفريق بعد اعتماد المحتوى، بدل عرض أشخاص وهميين.",
});
const features = [
  [
    "Delivery options",
    "خيارات التوصيل",
    "Choose an available shipping method after entering your address.",
    "اختر طريقة الشحن المتاحة بعد إدخال عنوانك.",
  ],
  [
    "Easy to shop",
    "تسوّق بسهولة",
    "A connected catalog and a cart that stays with your visit.",
    "كتالوج متصل وسلة تُحفظ أثناء زيارتك.",
  ],
  [
    "Here to help",
    "تواصل معنا",
    "Contact details will be published when support is ready.",
    "أرسل استفسارك عبر صفحة التواصل عند تفعيل الخدمة.",
  ],
  [
    "Returns information",
    "سياسة الإرجاع",
    "The approved returns policy will be added before launch.",
    "تُضاف السياسة المعتمدة قبل افتتاح المتجر.",
  ],
];
features.forEach(([en, ar, bodyEn, bodyAr], i) =>
  Object.assign(contentDefaults, {
    [`feature_${i + 1}_title_en`]: en,
    [`feature_${i + 1}_title_ar`]: ar,
    [`feature_${i + 1}_body_en`]: bodyEn,
    [`feature_${i + 1}_body_ar`]: bodyAr,
  }),
);
const scenes = [
  ["Honey + musk", "عسل + مسك", "honey", "honey-pot-on-yellow-background"],
  ["Aloe vera", "ألوفيرا", "aloe-vera", "aloever-on-white-background"],
  ["Lavender", "لافندر", "lavender", "lavander-field"],
  ["Strawberry", "فراولة", "strawberry", "piled-strawberry"],
  ["Coffee", "قهوة", "coffee", "coffee-beans-full"],
  [
    "Charcoal + musk",
    "فحم + مسك",
    "musk-charcoal",
    "diagonal-coal-piled-on-white-background",
  ],
];
contentDefaults.slide_count = "6";
scenes.forEach(([en, ar, file, scene], i) => {
  const prefix = `slide_${i + 1}_`;
  Object.assign(contentDefaults, {
    [prefix + "name_en"]: en,
    [prefix + "product"]: "",
    [prefix + "name_ar"]: ar,
    [prefix + "image"]: `/bubbles/${file}.webp`,
    [prefix + "hero_image"]: `/bubbles/${i === 0 ? "hero-honey" : file}.webp`,
    [prefix + "background"]: `/bubbles/scenes/${scene}.webp`,
    [prefix + "alt_en"]: `bubbles ${en}`,
    [prefix + "alt_ar"]: `صابون bubbles ${ar}`,
  });
});
export function validateContent(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid content");
  const source = input as Record<string, unknown>;
  const value: Record<string, string> = {};
  for (const key of Object.keys(contentDefaults)) {
    const raw = source[key];
    const long = /^(privacy|terms|shipping|returns)_/.test(key);
    if (
      typeof raw !== "string" ||
      raw.length >
        (long
          ? 20000
          : key.startsWith("hero_description") ||
              key.includes("_body_") ||
              key.startsWith("help_points")
            ? 1000
            : 300) ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw)
    )
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Invalid field: ${key}`,
      );
    const text = raw.trim();
    if (
      /^slide_\d+_(image|hero_image|background)$/.test(key) ||
      /^(why_image|help_image(?:_[23])?)$/.test(key)
    ) {
      let safe =
        /^\/(?!\/)[a-zA-Z0-9_./-]+$/.test(text) && !text.includes("..");
      try {
        const url = new URL(text);
        safe = url.protocol === "https:" && !url.username && !url.password;
      } catch {}
      if (!safe)
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Invalid image: ${key}`,
        );
    }
    if (/^slide_\d+_(name|alt)_/.test(key) && !text)
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `Required: ${key}`);
    if (key === "slide_count" && !/^[1-6]$/.test(text))
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "One to six slides required",
      );
    if (
      /^slide_\d+_product$/.test(key) &&
      text &&
      !/^[a-z0-9][a-z0-9-]{0,199}$/.test(text)
    )
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Invalid product handle: ${key}`,
      );
    if (key === "featured_handles" && text) {
      const handles = text.split(",");
      if (
        handles.length > 3 ||
        new Set(handles).size !== handles.length ||
        handles.some((h) => !/^[a-z0-9][a-z0-9-]{0,199}$/.test(h))
      )
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Select up to three distinct product handles",
        );
    }
    if (key === "home_sections" && text) {
      const sections = text.split(",");
      const allowed = [
        "products",
        "why",
        "help",
        "popular",
        "showcase",
        "journal",
      ];
      if (
        new Set(sections).size !== sections.length ||
        sections.some((k) => !allowed.includes(k))
      )
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Invalid homepage sections",
        );
    }
    if (key.startsWith("footer_links_") && text) {
      const links = text.split(",");
      if (
        links.length > 8 ||
        new Set(links).size !== links.length ||
        links.some(
          (k) =>
            ![
              "home",
              "shop",
              "about",
              "blog",
              "contact",
              "account",
              "cart",
              "checkout",
            ].includes(k),
        )
      )
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Invalid footer links",
        );
    }
    value[key] = text;
  }
  if (
    !value.home_title_en ||
    !value.home_title_ar ||
    !value.primary_cta_en ||
    !value.primary_cta_ar
  )
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Missing heading or action label",
    );
  const nav = value.navigation.split(",");
  if (
    !nav.length ||
    new Set(nav).size !== nav.length ||
    nav.some(
      (n) => !["home", "shop", "about", "blog", "contact"].includes(n),
    ) ||
    !nav.includes("shop")
  )
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Invalid navigation; shop is required",
    );
  return value;
}
export async function contentRecord(scope: MedusaContainer) {
  const { store } = await brandRecord(scope);
  const record = store.metadata?.platform_content as
    | {
        schema_version?: number;
        draft?: Record<string, string>;
        published?: Record<string, string>;
      }
    | undefined;
  if (record?.schema_version && record.schema_version !== 1)
    throw new Error("Unsupported content schema");
  const draft = validateContent({ ...contentDefaults, ...record?.draft });
  const published = validateContent({
    ...contentDefaults,
    ...record?.published,
  });
  return { draft, published, revision: brandRevision({ draft, published }) };
}

export async function validateContentProducts(
  scope: MedusaContainer,
  content: Record<string, string>,
) {
  const handles = [
    ...new Set([
      ...(content.featured_handles ? content.featured_handles.split(",") : []),
      ...Array.from(
        { length: Number(content.slide_count) },
        (_, i) => content[`slide_${i + 1}_product`],
      ).filter(Boolean),
    ]),
  ];
  if (!handles.length) return;
  const query = scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["handle", "status", "sales_channels.id"],
    filters: { handle: handles },
  });
  const { store } = await brandRecord(scope);
  const channel = store.default_sales_channel_id;
  if (
    !channel ||
    handles.some(
      (handle) =>
        !products.some(
          (p) =>
            p.handle === handle &&
            p.status === "published" &&
            p.sales_channels?.some((c) => c?.id === channel),
        ),
    )
  )
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Product targets must be published in the store default sales channel",
    );
}
