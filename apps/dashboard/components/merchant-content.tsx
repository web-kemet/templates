"use client";
import { starterCopyReplacement } from "@bubbles/locale/content-starter-copy";
import { ContentStarterReview } from "./content-starter-review";
import type { renderContentPreview } from "../lib/content-preview-actions";
import { ContentStorefrontPreview } from "./content-storefront-preview";
import { PolicyDocumentImport } from "./policy-document-import";
import { message } from "@bubbles/locale/merchant-messages";
import { useActionState, useState, useEffect, useRef } from "react";
import { ContentEditorSection } from "./content-editor-section";
import { MerchantChoiceList } from "./merchant-choice-list";
import { saveContent } from "../lib/content-actions";
const names: Record<string, [string, string, string]> = {
  home_title: [
    message("en", "m0856"),
    message("ar", "m0856"),
    message("tr", "m0856"),
  ],
  hero_description: [
    message("en", "m0857"),
    message("ar", "m0857"),
    message("tr", "m0857"),
  ],
  primary_cta: [
    message("en", "m0858"),
    message("ar", "m0858"),
    message("tr", "m0858"),
  ],
  secondary_cta: [
    message("en", "m0859"),
    message("ar", "m0859"),
    message("tr", "m0859"),
  ],
  privacy: [
    message("en", "m0860"),
    message("ar", "m0860"),
    message("tr", "m0860"),
  ],
  terms: [
    message("en", "m0861"),
    message("ar", "m0861"),
    message("tr", "m0861"),
  ],
  shipping: [
    message("en", "m0862"),
    message("ar", "m0862"),
    message("tr", "m0862"),
  ],
  returns: [
    message("en", "m0863"),
    message("ar", "m0863"),
    message("tr", "m0863"),
  ],
  seo_description: [
    message("en", "m0864"),
    message("ar", "m0864"),
    message("tr", "m0864"),
  ],
};
Object.assign(names, {
  products_title: [
    message("en", "m0865"),
    message("ar", "m0865"),
    message("tr", "m0865"),
  ],
  products_body: [
    message("en", "m0866"),
    message("ar", "m0866"),
    message("tr", "m0866"),
  ],
  why_title: [
    message("en", "m0867"),
    message("ar", "m0867"),
    message("tr", "m0867"),
  ],
  why_body: [
    message("en", "m0868"),
    message("ar", "m0868"),
    message("tr", "m0868"),
  ],
  why_alt: [
    message("en", "m0869"),
    message("ar", "m0869"),
    message("tr", "m0869"),
  ],
  help_title: [
    message("en", "m0870"),
    message("ar", "m0870"),
    message("tr", "m0870"),
  ],
  help_body: [
    message("en", "m0871"),
    message("ar", "m0871"),
    message("tr", "m0871"),
  ],
  help_alt: [
    message("en", "m0872"),
    message("ar", "m0872"),
    message("tr", "m0872"),
  ],
  help_points: [
    message("en", "m0873"),
    message("ar", "m0873"),
    message("tr", "m0873"),
  ],
  about_title: [
    message("en", "m0874"),
    message("ar", "m0874"),
    message("tr", "m0874"),
  ],
  about_body: [
    message("en", "m0875"),
    message("ar", "m0875"),
    message("tr", "m0875"),
  ],
  footer_note: [
    message("en", "m0876"),
    message("ar", "m0876"),
    message("tr", "m0876"),
  ],
});
for (let i = 1; i <= 4; i++) {
  names[`feature_${i}_title`] = [
    `Why shop with us: benefit ${i} heading`,
    `لماذا تختارنا: عنوان الفائدة ${i}`,
    `Neden bizi seçmelisiniz: avantaj ${i} başlığı`,
  ];
  names[`feature_${i}_body`] = [
    `Why shop with us: benefit ${i} description`,
    `لماذا تختارنا: وصف الفائدة ${i}`,
    `Neden bizi seçmelisiniz: avantaj ${i} açıklaması`,
  ];
}
export function MerchantContent({
  initial,
  locale,
  previewAction,
  products,
  assets = [],
}: {
  previewAction: typeof renderContentPreview;
  initial: Record<string, string>;
  locale: "en" | "ar" | "tr";
  products: { handle: string; title: string }[];
  assets?: { id: string; url: string; alt_en: string; alt_ar: string }[];
}) {
  const [state, action, pending] = useActionState(saveContent, {
    values: initial,
  });
  const [edits, setEdits] = useState<Record<string, string>>({});
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.notice) {
      notice.current?.focus();
      if (["saved", "published"].includes(state.notice)) setEdits({});
    }
  }, [state]);

  const draft = { ...state.values, ...edits };
  const words = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  const navigation = [
    ["home", words("Home", "الرئيسية", "Ana sayfa")],
    ["shop", words("Shop (required)", "المتجر (مطلوب)", "Mağaza (zorunlu)")],
    ["about", words("About us", "من نحن", "Hakkımızda")],
    ["blog", words("Blog", "المدونة", "Blog")],
    ["contact", words("Contact", "اتصل بنا", "İletişim")],
  ];
  const sections = [
    [
      "products",
      words("Product collection", "مجموعة المنتجات", "Ürün koleksiyonu"),
    ],
    [
      "why",
      words("Why shop with us", "لماذا تختارنا", "Neden bizi seçmelisiniz"),
    ],
    [
      "help",
      words("About our products", "عن منتجاتنا", "Ürünlerimiz hakkında"),
    ],
    [
      "popular",
      words("Popular products", "المنتجات الشائعة", "Popüler ürünler"),
    ],
    [
      "showcase",
      words(
        "Featured product showcase",
        "عرض المنتج المميز",
        "Öne çıkan ürün vitrini",
      ),
    ],
    [
      "journal",
      words("Latest blog articles", "أحدث المقالات", "Son blog yazıları"),
    ],
  ];
  const ar = locale === "ar";

  const groups = [
    {
      id: "navigation",
      title: words(
        "Navigation & visible sections",
        "التنقل والأقسام الظاهرة",
        "Gezinme ve görünür bölümler",
      ),
      image: "navigation-and-sections",
    },
    {
      id: "home_title",
      title: words("Homepage hero", "الواجهة الرئيسية", "Ana sayfa üst afişi"),
      image: "hero",
    },
    {
      id: "products_title",
      title: words("Product collection", "مجموعة المنتجات", "Ürün koleksiyonu"),
      image: "products",
    },
    {
      id: "why_title",
      title: words(
        "Why shop with us",
        "لماذا تختارنا",
        "Neden bizi seçmelisiniz",
      ),
      image: "why-shop-with-us",
    },
    {
      id: "help_title",
      title: words("About our products", "عن منتجاتنا", "Ürünlerimiz hakkında"),
      image: "about-our-products",
    },
    {
      id: "slides",
      title: words(
        "Slideshow & banner images",
        "صور الشرائح والواجهة",
        "Slayt gösterisi ve afiş görselleri",
      ),
      image: "product-slideshow",
    },
    {
      id: "about_title",
      title: words("About us page", "صفحة من نحن", "Hakkımızda sayfası"),
      image: "about-page",
    },
    {
      id: "footer",
      title: words(
        "Footer links & note",
        "روابط التذييل وملاحظته",
        "Alt bilgi bağlantıları ve notu",
      ),
      image: "footer",
    },
    {
      id: "privacy",
      title: words(
        "Policies & search description",
        "السياسات ووصف البحث",
        "Politikalar ve arama açıklaması",
      ),
      image: "policies-and-search-description",
    },
  ];
  const imageLabels: Record<string, string> = {
    why_image: message(locale, "m0124"),
    help_image: message(locale, "m0125"),
    help_image_2: message(locale, "m0126"),
    help_image_3: message(locale, "m0127"),
  };

  const renderTextFields = (keys: string[]) => (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,320px),1fr))",
        gap: 20,
      }}
    >
      {keys
        .map((key) => [key, names[key]] as const)
        .flatMap(([key, labels]) =>
          ["en", "ar"].map((language) => (
            <div
              key={`${key}_${language}`}
              id={`field-${key}-${language}`}
              tabIndex={-1}
              style={{ display: "grid", gap: 8 }}
            >
              <label htmlFor={`text-${key}-${language}`}>
                {labels[locale === "tr" ? 2 : ar ? 1 : 0]} —{" "}
                {language === "ar" ? "العربية" : "English"}
              </label>
              {["privacy", "terms", "shipping", "returns"].includes(key) && (
                <PolicyDocumentImport
                  locale={locale}
                  label={labels[locale === "tr" ? 2 : ar ? 1 : 0]}
                  language={language}
                  onApply={(text) => {
                    setEdits((current) => ({
                      ...current,
                      [`${key}_${language}`]: text,
                    }));
                    requestAnimationFrame(() =>
                      document
                        .getElementById(`text-${key}-${language}`)
                        ?.focus(),
                    );
                  }}
                />
              )}
              <textarea
                id={`text-${key}-${language}`}
                aria-label={`${labels[locale === "tr" ? 2 : ar ? 1 : 0]} — ${language}`}
                name={`${key}_${language}`}
                dir={language === "ar" ? "rtl" : "ltr"}
                value={draft[`${key}_${language}`] || ""}
                onChange={(e) =>
                  setEdits((current) => ({
                    ...current,
                    [`${key}_${language}`]: e.target.value,
                  }))
                }
                rows={
                  ["privacy", "terms", "shipping", "returns"].includes(key)
                    ? 8
                    : 3
                }
                maxLength={
                  ["privacy", "terms", "shipping", "returns"].includes(key)
                    ? 20000
                    : key === "hero_description" ||
                        key.includes("_body") ||
                        key === "help_points"
                      ? 1000
                      : 300
                }
              />
            </div>
          )),
        )}
    </div>
  );
  const renderImages = (keys: string[]) => (
    <fieldset>
      <legend>{message(locale, "m0123")}</legend>
      <p>
        <a href={`/${locale}/media`} target="_blank" rel="noopener noreferrer">
          {message(locale, "uploadLibraryImage")}
        </a>
      </p>
      {keys
        .map((key) => [key, imageLabels[key]] as const)
        .map(([key, label]) => (
          <label key={key} style={{ display: "grid", gap: 8, marginBlock: 12 }}>
            {label}
            <input
              name={key}
              value={draft[key] || ""}
              onChange={(e) =>
                setEdits((current) => ({ ...current, [key]: e.target.value }))
              }
              required
              maxLength={300}
            />
            <select
              aria-label={`${label} — ${message(locale, "chooseLibraryImage")}`}
              value=""
              onChange={(e) => {
                if (e.target.value)
                  setEdits((current) => ({
                    ...current,
                    [key]: e.target.value,
                  }));
              }}
            >
              <option value="">{message(locale, "chooseLibraryImage")}</option>
              {assets.map((asset) => (
                <option key={asset.id} value={asset.url}>
                  {ar ? asset.alt_ar : asset.alt_en}
                </option>
              ))}
            </select>
            {draft[key]?.startsWith("/bubbles/") && (
              <span className="m-help">
                {message(locale, "sampleImageNotice")}
              </span>
            )}
            {draft[key] && (
              <img
                className="m-editor-image-preview"
                src={draft[key]}
                alt={label}
              />
            )}
          </label>
        ))}
    </fieldset>
  );
  const slideFields = (
    <fieldset>
      <legend>{message(locale, "m0113")}</legend>
      <p>{message(locale, "m0114")}</p>
      <label>
        {message(locale, "m0115")}
        <select name="slide_count" defaultValue={state.values.slide_count}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <option key={i} value={i}>
              {i}
            </option>
          ))}
        </select>
      </label>
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <details key={i}>
          <summary>
            {message(locale, "m0116")} {i}
          </summary>
          <div style={{ display: "grid", gap: 12, paddingBlock: 16 }}>
            {Object.entries({
              product: message(locale, "m0117"),
              name_en: message(locale, "m0118"),
              name_ar: message(locale, "m0119"),
              image: message(locale, "m0120"),
              hero_image: message(locale, "m0121"),
              background: message(locale, "m0122"),
              alt_en: message(locale, "m0025"),
              alt_ar: message(locale, "m0026"),
            }).map(([field, label]) => (
              <label key={field} style={{ display: "grid", gap: 6 }}>
                {label}
                {field === "product" ? (
                  <select
                    name={`slide_${i}_${field}`}
                    value={draft[`slide_${i}_${field}`] || ""}
                    onChange={(e) =>
                      setEdits((current) => ({
                        ...current,
                        [`slide_${i}_${field}`]: e.target.value,
                      }))
                    }
                  >
                    <option value="">
                      {words(
                        "No linked product",
                        "دون منتج مرتبط",
                        "Bağlı ürün yok",
                      )}
                    </option>
                    {draft[`slide_${i}_${field}`] &&
                      !products.some(
                        (p) => p.handle === draft[`slide_${i}_${field}`],
                      ) && (
                        <option value={draft[`slide_${i}_${field}`]}>
                          {words(
                            "Previously linked product is unavailable",
                            "المنتج المرتبط سابقًا غير متاح",
                            "Önceden bağlı ürün kullanılamıyor",
                          )}
                        </option>
                      )}
                    {products.map((p) => (
                      <option key={p.handle} value={p.handle}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    name={`slide_${i}_${field}`}
                    value={draft[`slide_${i}_${field}`] || ""}
                    onChange={(e) =>
                      setEdits((current) => ({
                        ...current,
                        [`slide_${i}_${field}`]: e.target.value,
                      }))
                    }
                    list={
                      field === "product"
                        ? "published-product-handles"
                        : undefined
                    }
                    required
                    maxLength={300}
                  />
                )}
                {["image", "hero_image", "background"].includes(field) && (
                  <>
                    <select
                      aria-label={`${label} — ${message(locale, "chooseLibraryImage")}`}
                      value=""
                      onChange={(e) => {
                        if (e.target.value)
                          setEdits((current) => ({
                            ...current,
                            [`slide_${i}_${field}`]: e.target.value,
                          }));
                      }}
                    >
                      <option value="">
                        {message(locale, "chooseLibraryImage")}
                      </option>
                      {assets.map((asset) => (
                        <option key={asset.id} value={asset.url}>
                          {ar ? asset.alt_ar : asset.alt_en}
                        </option>
                      ))}
                    </select>
                    {draft[`slide_${i}_${field}`]?.startsWith("/bubbles/") && (
                      <span className="m-help">
                        {message(locale, "sampleImageNotice")}
                      </span>
                    )}
                    {draft[`slide_${i}_${field}`] && (
                      <img
                        className="m-editor-image-preview"
                        src={draft[`slide_${i}_${field}`]}
                        alt={label}
                      />
                    )}
                  </>
                )}
              </label>
            ))}
          </div>
        </details>
      ))}
    </fieldset>
  );
  return (
    <form
      action={action}
      className="m-panel m-content m-guided-content"
      aria-busy={pending}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="_revision" value={state.values._revision} />
      <fieldset
        disabled={pending}
        className="m-product-fields"
        aria-label={message(locale, "m0393")}
      >
        <p>{message(locale, "m0101")}</p>
        <nav
          className="m-editor-map"
          aria-label={message(locale, "contentMapTitle")}
        >
          <h2>{message(locale, "contentMapTitle")}</h2>
          <p>{message(locale, "contentGuideIntro")}</p>
          {groups.map((group) => (
            <a key={group.id} href={`#content-${group.id}`}>
              {group.title}
            </a>
          ))}
        </nav>
        <ContentStarterReview
          values={draft}
          locale={locale}
          disabled={pending}
          onApply={(field, expected) => {
            setEdits((current) => {
              const latest = current[field] ?? state.values[field];
              if (latest !== expected) return current;
              const replacement = starterCopyReplacement(field, latest);
              return replacement === undefined
                ? current
                : { ...current, [field]: replacement };
            });
          }}
        />
        {state.notice && (
          <div
            ref={notice}
            tabIndex={-1}
            data-content-notice={state.notice}
            role={
              ["saved", "published"].includes(state.notice) ? "status" : "alert"
            }
          >
            <p>
              {state.notice === "unconfirmed"
                ? words(
                    "The save result could not be confirmed. Your text is kept here. Check saved content in a new tab before retrying; it may already have been saved or published.",
                    "تعذر تأكيد نتيجة الحفظ. النص محفوظ هنا. راجع المحتوى المحفوظ في علامة تبويب جديدة قبل المحاولة مجددًا؛ ربما حُفظ أو نُشر بالفعل.",
                    "Kaydetme sonucu doğrulanamadı. Metniniz burada korunmuştur. Yeniden denemeden önce kayıtlı içeriği yeni sekmede kontrol edin; zaten kaydedilmiş veya yayımlanmış olabilir.",
                  )
                : state.notice === "conflict"
                  ? words(
                      "Content changed elsewhere. Your text is kept here. Copy your work before reloading.",
                      "تغير المحتوى في مكان آخر. النص محفوظ هنا. انسخ عملك قبل إعادة التحميل.",
                      "İçerik başka bir yerde değişti. Metniniz burada korunmuştur. Yenilemeden önce çalışmanızı kopyalayın.",
                    )
                  : ["error", "invalid"].includes(state.notice)
                    ? message(locale, "m0102")
                    : state.notice === "published"
                      ? message(locale, "m0103")
                      : message(locale, "m0104")}
            </p>
            {!["saved", "published"].includes(state.notice) && (
              <a href={`/${locale}/content`} target="_blank" rel="noreferrer">
                {words(
                  "Check saved content (new tab)",
                  "مراجعة المحتوى المحفوظ (علامة تبويب جديدة)",
                  "Kayıtlı içeriği kontrol et (yeni sekme)",
                )}
              </a>
            )}
          </div>
        )}
        {groups.map((group) => (
          <ContentEditorSection key={group.id} {...group} locale={locale}>
            {group.id === "navigation" && (
              <>
                {" "}
                <MerchantChoiceList
                  key={`nav-${state.values._revision}`}
                  name="navigation"
                  label={message(locale, "m0105")}
                  initial={state.values.navigation}
                  choices={navigation.map(([value, label]) => ({
                    value,
                    label,
                    disabled: value === "shop",
                  }))}
                />
                <MerchantChoiceList
                  key={`sections-${state.values._revision}`}
                  name="home_sections"
                  label={message(locale, "m0109")}
                  initial={state.values.home_sections}
                  choices={sections.map(([value, label]) => ({ value, label }))}
                />
              </>
            )}
            {group.id === "home_title" && (
              <>
                {renderTextFields([
                  "home_title",
                  "hero_description",
                  "primary_cta",
                  "secondary_cta",
                ])}
                <p>
                  <a href="#content-slides">
                    {message(locale, "contentGuideBannerImages")}
                  </a>
                </p>
              </>
            )}
            {group.id === "products_title" && (
              <>
                {renderTextFields(["products_title", "products_body"])}{" "}
                <MerchantChoiceList
                  key={`featured-${state.values._revision}`}
                  name="featured_handles"
                  label={message(locale, "m0110")}
                  initial={state.values.featured_handles}
                  maxSelections={3}
                  choices={products.map((p) => ({
                    value: p.handle,
                    label: p.title,
                  }))}
                />
              </>
            )}
            {group.id === "why_title" && (
              <>
                {renderTextFields([
                  "why_title",
                  "why_body",
                  ...[1, 2, 3, 4].flatMap((i) => [
                    `feature_${i}_title`,
                    `feature_${i}_body`,
                  ]),
                  "why_alt",
                ])}
                {renderImages(["why_image"])}
              </>
            )}
            {group.id === "help_title" && (
              <>
                {renderTextFields([
                  "help_title",
                  "help_body",
                  "help_points",
                  "help_alt",
                ])}
                {renderImages(["help_image", "help_image_2", "help_image_3"])}
              </>
            )}
            {group.id === "slides" && slideFields}
            {group.id === "about_title" &&
              renderTextFields(["about_title", "about_body"])}
            {group.id === "footer" && (
              <>
                {" "}
                {[1, 2, 3].map((i) => (
                  <MerchantChoiceList
                    key={`footer-${i}-${state.values._revision}`}
                    name={`footer_links_${i}`}
                    label={`${message(locale, "m0111")} ${i}`}
                    initial={state.values[`footer_links_${i}`]}
                    choices={[
                      ...navigation.map(([value, label]) => ({
                        value,
                        label:
                          value === "shop"
                            ? words("Shop", "المتجر", "Mağaza")
                            : label,
                      })),
                      {
                        value: "account",
                        label: words(
                          "Customer account",
                          "حساب العميل",
                          "Müşteri hesabı",
                        ),
                      },
                      {
                        value: "cart",
                        label: words(
                          "Shopping cart",
                          "سلة التسوق",
                          "Alışveriş sepeti",
                        ),
                      },
                      {
                        value: "checkout",
                        label: words("Checkout", "إتمام الشراء", "Ödeme"),
                      },
                    ]}
                  />
                ))}
                {renderTextFields(["footer_note"])}
              </>
            )}
            {group.id === "privacy" &&
              renderTextFields([
                "privacy",
                "terms",
                "shipping",
                "returns",
                "seo_description",
              ])}
          </ContentEditorSection>
        ))}
        <p>{message(locale, "m0128")}</p>
        <p>{message(locale, "m0129")}</p>
        <button type="submit" name="_operation" value="save" disabled={pending}>
          {message(locale, "m0052")}
        </button>{" "}
        <button
          type="submit"
          name="_operation"
          value="publish"
          disabled={pending}
        >
          {message(locale, "m0130")}
        </button>{" "}
        <ContentStorefrontPreview
          locale={locale}
          disabled={pending}
          previewAction={previewAction}
        />
      </fieldset>
    </form>
  );
}
