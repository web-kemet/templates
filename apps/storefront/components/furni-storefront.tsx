import { storefrontContent } from "../lib/content";
import { brandSettings } from "../lib/brand";
import { cartFeedback, MAX_CART_QUANTITY } from "../lib/cart-validation";
import { mediaUrl } from "../lib/commerce";
import { CustomerAccount } from "./customer-account";
import { notFound } from "next/navigation";
import {
  available,
  preferredVariant,
  titleOf,
  collectionTitle,
  catalogView,
} from "../lib/catalog-view";
import { ProductOptions } from "./product-options";
import {
  Plus,
  ShoppingBag,
  UserRound,
  Truck,
  LifeBuoy,
  RefreshCcw,
  Mail,
  MapPin,
  Phone,
} from "@bubbles/ui";
import {
  catalog,
  currentCart,
  money,
  store,
  type Cart,
  type Product,
} from "../lib/commerce";
import { cartAction } from "../lib/actions";
import {
  CheckoutFormsProvider,
  CheckoutAddressForm,
  CheckoutShippingForm,
} from "./checkout-forms";
import {
  checkoutCountries,
  checkoutRevision,
  shippingQuotes,
  type CheckoutCountry,
} from "../lib/checkout";
import { Submit } from "./furni-interactions";
import { HeroMedia, ProductSwiper } from "./hero-media";

type Locale = "ar" | "en";
const routes = ["", "shop", "about", "blog", "contact"];
const labels = {
  en: ["Home", "Shop", "About us", "Journal", "Contact us"],
  ar: ["الرئيسية", "المتجر", "من نحن", "المجلّة", "تواصل معنا"],
};
const brand = (file: string) => `/bubbles/${file}`;
const journalImages = ["basket.webp", "lineup.webp", "honey.webp"];
function Reference({ ar }: { ar: boolean }) {
  return (
    <small className="f-reference">
      {ar
        ? "صور بعض منتجات الكتالوج التجريبي لم تُضف بعد."
        : "Some demo catalog products are still awaiting photography."}
    </small>
  );
}
function Hidden({ locale, operation }: { locale: Locale; operation?: string }) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      {operation && <input type="hidden" name="operation" value={operation} />}
    </>
  );
}
function ProductCard({
  product,
  index,
  locale,
}: {
  product: Product;
  index: number;
  locale: Locale;
}) {
  const ar = locale === "ar";
  const variant = preferredVariant(product);
  const price = variant?.calculated_price;
  const name =
    (ar ? product.metadata?.title_ar : product.metadata?.title_en) ||
    product.title;
  return (
    <article className="f-product">
      <img
        className="f-product-image"
        src={mediaUrl(product.thumbnail) || brand("image-pending.svg")}
        alt={
          product.thumbnail
            ? name
            : ar
              ? "صورة المنتج غير متاحة بعد"
              : "Product photograph pending"
        }
      />
      <h3>
        <a href={`/${locale}/products/${encodeURIComponent(product.handle)}`}>
          {name}
        </a>
      </h3>
      <p className="f-variant">
        <bdi dir="ltr">{variant?.title}</bdi>
      </p>
      <strong>
        {price
          ? money(price.calculated_amount, price.currency_code, locale)
          : ar
            ? "السعر غير متاح"
            : "Price unavailable"}
      </strong>
      {variant && (
        <form action={cartAction}>
          <Hidden locale={locale} operation="add" />
          <input type="hidden" name="variant" value={variant.id} />
          <Submit
            label={`${ar ? "أضف إلى السلة" : "Add to cart"}: ${name}`}
            className="f-plus"
            disabled={!available(variant)}
          >
            <Plus aria-hidden="true" />
          </Submit>
        </form>
      )}
    </article>
  );
}
function Products({
  products,
  locale,
  intro = false,
}: {
  products: Product[];
  locale: Locale;
  intro?: boolean;
}) {
  const ar = locale === "ar";
  return (
    <section className="f-section f-products">
      <div
        className={`f-container f-product-grid ${intro ? "f-intro-grid" : ""}`}
      >
        {intro && (
          <div className="f-product-intro">
            <h2>
              {ar
                ? "تفاصيل بسيطة.\nلحظات كل يوم."
                : "Simple details.\nEveryday moments."}
            </h2>
            <p>
              {ar
                ? "استكشف منتجات bubbles من كتالوج التطوير. التفاصيل والأسعار من Medusa."
                : "Explore bubbles products from the development catalog. Product details and prices come from Medusa."}
            </p>
            <a href={`/${locale}/shop`} className="f-btn">
              {ar ? "استكشف" : "Explore"}
            </a>
          </div>
        )}
        {(intro ? products.slice(0, 3) : products).map((p, i) => (
          <ProductCard key={p.id} product={p} index={i} locale={locale} />
        ))}
      </div>
      {!products.length && (
        <div className="f-container" role="status">
          {ar
            ? "لا توجد منتجات تطابق اختيارك. جرّب تعديل البحث أو المرشّحات."
            : "No products match your selection. Try changing your search or filters."}
        </div>
      )}
    </section>
  );
}
function ShopListing({
  products,
  locale,
  query,
}: {
  products: Product[];
  locale: Locale;
  query: Record<string, string | undefined>;
}) {
  const ar = locale === "ar";
  const view = catalogView(products, query, locale);
  const groups = [
    ...new Map(
      products
        .filter((p) => p.collection)
        .map((p) => [p.collection!.handle, p]),
    ).values(),
  ];
  function pageUrl(page: number) {
    const params = new URLSearchParams();
    if (view.q) params.set("q", view.q);
    if (view.sort !== "name") params.set("sort", view.sort);
    if (view.collection) params.set("collection", view.collection);
    if (view.stock) params.set("stock", "available");
    params.set("p", String(page));
    return `/${locale}/shop?${params}`;
  }
  return (
    <>
      <section className="f-catalog-tools">
        <div className="f-container">
          <nav
            className="f-collections"
            aria-label={ar ? "المجموعات" : "Collections"}
          >
            <a
              href={`/${locale}/shop`}
              aria-current={!view.collection ? "page" : undefined}
            >
              {ar ? "كل المنتجات" : "All products"}
            </a>
            {groups.map((p) => (
              <a
                key={p.collection!.id}
                href={`/${locale}/collections/${encodeURIComponent(p.collection!.handle)}`}
                aria-current={
                  view.collection === p.collection!.handle ? "page" : undefined
                }
              >
                {collectionTitle(p, locale)}
              </a>
            ))}
          </nav>
          <form
            method="get"
            action={`/${locale}/shop`}
            className="f-filter-form"
          >
            <label>
              {ar ? "ابحث في المجموعة" : "Search the collection"}
              <input
                type="search"
                name="q"
                defaultValue={view.q}
                maxLength={100}
                placeholder={ar ? "اسم المنتج أو رمزه" : "Product name or SKU"}
              />
            </label>
            <label>
              {ar ? "المجموعة" : "Collection"}
              <select name="collection" defaultValue={view.collection}>
                <option value="">
                  {ar ? "جميع المجموعات" : "All collections"}
                </option>
                {groups.map((p) => (
                  <option key={p.collection!.id} value={p.collection!.handle}>
                    {collectionTitle(p, locale)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ar ? "ترتيب حسب" : "Sort by"}
              <select name="sort" defaultValue={view.sort}>
                <option value="name">{ar ? "الاسم" : "Name"}</option>
                <option value="price-asc">
                  {ar ? "السعر: من الأقل للأعلى" : "Price: low to high"}
                </option>
                <option value="price-desc">
                  {ar ? "السعر: من الأعلى للأقل" : "Price: high to low"}
                </option>
              </select>
            </label>
            <label className="f-stock-filter">
              <input
                type="checkbox"
                name="stock"
                value="available"
                defaultChecked={view.stock}
              />
              {ar ? "المتوفر فقط" : "In stock only"}
            </label>
            <button type="submit" className="f-btn">
              {ar ? "تطبيق" : "Apply"}
            </button>
            <a className="f-reset" href={`/${locale}/shop`}>
              {ar ? "إعادة ضبط" : "Reset"}
            </a>
          </form>
          <p className="f-result-count" role="status">
            {new Intl.NumberFormat(locale).format(view.total)}{" "}
            {ar ? "منتج" : "products"}
            {view.collection &&
              ` · ${groups.find((p) => p.collection?.handle === view.collection) ? collectionTitle(groups.find((p) => p.collection?.handle === view.collection)!, locale) : view.collection}`}
          </p>
        </div>
      </section>
      <Products products={view.products} locale={locale} />
      {view.pages > 1 && (
        <nav
          className="f-container f-pagination"
          aria-label={ar ? "صفحات المنتجات" : "Product pages"}
        >
          {Array.from({ length: view.pages }, (_, i) => (
            <a
              key={i}
              href={pageUrl(i + 1)}
              aria-current={view.page === i + 1 ? "page" : undefined}
              aria-label={`${ar ? "الصفحة" : "Page"} ${i + 1}`}
            >
              {new Intl.NumberFormat(locale).format(i + 1)}
            </a>
          ))}
        </nav>
      )}
    </>
  );
}
function Features({ ar }: { ar: boolean }) {
  const icons = [Truck, ShoppingBag, LifeBuoy, RefreshCcw];
  const titles = ar
    ? ["خيارات التوصيل", "تسوّق بسهولة", "تواصل معنا", "سياسة الإرجاع"]
    : [
        "Delivery options",
        "Easy to shop",
        "Here to help",
        "Returns information",
      ];
  const bodies = ar
    ? [
        "اختر طريقة الشحن المتاحة بعد إدخال عنوانك.",
        "كتالوج متصل وسلة تُحفظ أثناء زيارتك.",
        "أرسل استفسارك عبر صفحة التواصل عند تفعيل الخدمة.",
        "تُضاف السياسة المعتمدة قبل افتتاح المتجر.",
      ]
    : [
        "Choose an available shipping method after entering your address.",
        "A connected catalog and a cart that stays with your visit.",
        "Contact details will be published when support is ready.",
        "The approved returns policy will be added before launch.",
      ];
  return (
    <div className="f-features">
      {icons.map((Icon, i) => (
        <div key={titles[i]}>
          <span className="f-feature-icon">
            <Icon aria-hidden="true" />
          </span>
          <h3>{titles[i]}</h3>
          <p>{bodies[i]}</p>
        </div>
      ))}
    </div>
  );
}
function Why({ ar }: { ar: boolean }) {
  return (
    <section className="f-section">
      <div className="f-container f-why">
        <div>
          <h2>{ar ? "كل ما تحتاجه، ببساطة" : "The everyday, made simpler"}</h2>
          <p>
            {ar
              ? "مساحة هادئة لاكتشاف مجموعتك اليومية. نجهّز تجربة bubbles، من اختيار المنتج إلى التوصيل."
              : "A quiet place to find your everyday collection. We are building the bubbles experience, from choosing a product to delivery."}
          </p>
          <Features ar={ar} />
        </div>
        <div className="f-why-image">
          <img
            src={brand("basket.webp")}
            loading="lazy"
            alt={
              ar
                ? "مجموعة صابون bubbles فوق مناشف بيضاء في سلّة"
                : "bubbles soaps on white towels in a woven basket"
            }
          />
        </div>
      </div>
    </section>
  );
}
function Help({ ar, locale }: { ar: boolean; locale: Locale }) {
  return (
    <section className="f-section">
      <div className="f-container f-help">
        <div className="f-collage">
          <img
            src={brand("basket.webp")}
            loading="lazy"
            alt={
              ar
                ? "مجموعة bubbles في سلّة المناشف"
                : "bubbles collection in a towel basket"
            }
          />
          <img src={brand("aloe-vera.webp")} loading="lazy" alt="" />
          <img src={brand("lavender.webp")} loading="lazy" alt="" />
        </div>
        <div>
          <h2>
            {ar
              ? "مكان صغير لروتين أجمل"
              : "A little space for a better everyday"}
          </h2>
          <p>
            {ar
              ? "ألوان وتفاصيل من مجموعة bubbles، لمساحة صغيرة في روتينك اليومي. استكشف المنتجات واختر ما يناسبك."
              : "Colors and details from the bubbles collection, with a little space in your everyday routine. Explore the products and find your bar."}
          </p>
          <ul className="f-list">
            {(ar
              ? [
                  "استكشف المجموعة",
                  "اختر الحجم المناسب",
                  "راجع سلّتك",
                  "اختر طريقة التوصيل",
                ]
              : [
                  "Explore the collection",
                  "Choose your size",
                  "Review your cart",
                  "Select your delivery",
                ]
            ).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <a href={`/${locale}/shop`} className="f-btn">
            {ar ? "استكشف" : "Explore"}
          </a>
        </div>
      </div>
    </section>
  );
}
const articles = [
  ["A place for the everyday", "مساحة لتفاصيل كل يوم"],
  ["Getting to know your collection", "تعرّف إلى مجموعتك"],
  ["Making room for a new routine", "بداية روتين جديد"],
];
function Journal({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  return (
    <section className="f-section">
      <div className="f-container">
        <div className="f-section-heading">
          <h2>{ar ? "من المجلّة" : "From the journal"}</h2>
          <a href={`/${locale}/blog`}>
            {ar ? "جميع المقالات" : "View all posts"}
          </a>
        </div>
        <div className="f-journal">
          {articles.map((a, i) => (
            <article key={a[0]}>
              <a href={`/${locale}/article?story=${i}`}>
                <img
                  src={brand(journalImages[i])}
                  loading="lazy"
                  alt={
                    ar
                      ? "صورة من مجموعة bubbles"
                      : "bubbles collection editorial image"
                  }
                />
                <h3>{a[ar ? 1 : 0]}</h3>
              </a>
              <p>
                {ar
                  ? "فريق bubbles · مسودة تحريرية"
                  : "bubbles editorial · Preview draft"}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
function Totals({ cart, locale }: { cart: Cart; locale: Locale }) {
  const ar = locale === "ar";
  return (
    <dl className="f-totals">
      {[
        [ar ? "المجموع الفرعي" : "Subtotal", cart.item_subtotal],
        [ar ? "الخصم" : "Discount", -cart.discount_subtotal],
        [ar ? "الشحن" : "Shipping", cart.shipping_subtotal],
        [ar ? "الضريبة" : "Tax", cart.tax_total],
        [ar ? "الإجمالي" : "Total", cart.total],
      ].map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{money(Number(value), cart.currency_code, locale)}</dd>
        </div>
      ))}
    </dl>
  );
}
async function CartPage({
  cart,
  locale,
}: {
  cart: Cart | null;
  locale: Locale;
}) {
  const ar = locale === "ar";
  return (
    <section className="f-section">
      <div className="f-container">
        {!cart?.items.length ? (
          <div className="f-empty">
            <ShoppingBag aria-hidden="true" />
            <h2>{ar ? "سلّتك فارغة" : "Your cart is empty"}</h2>
            <a href={`/${locale}/shop`} className="f-btn">
              {ar ? "ابدأ التسوّق" : "Start shopping"}
            </a>
          </div>
        ) : (
          <>
            <div
              className="f-table-scroll"
              role="region"
              aria-label={ar ? "محتويات السلة" : "Cart contents"}
              tabIndex={0}
            >
              <table className="f-cart-table">
                <thead>
                  <tr>
                    {(ar
                      ? [
                          "الصورة",
                          "المنتج",
                          "السعر",
                          "الكمية",
                          "الإجمالي",
                          "إزالة",
                        ]
                      : [
                          "Image",
                          "Product",
                          "Price",
                          "Quantity",
                          "Total",
                          "Remove",
                        ]
                    ).map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cart.items.map((item, i) => (
                    <tr key={item.id}>
                      <td>
                        <img
                          src={
                            mediaUrl(item.thumbnail) ||
                            brand("image-pending.svg")
                          }
                          alt={
                            item.thumbnail
                              ? item.product_title || item.title
                              : ar
                                ? "صورة المنتج غير متاحة بعد"
                                : "Product photograph pending"
                          }
                        />
                      </td>
                      <td>
                        <h2>{item.product_title || item.title}</h2>
                        <small dir="ltr">{item.variant_title}</small>
                      </td>
                      <td>
                        {money(item.unit_price, cart.currency_code, locale)}
                      </td>
                      <td>
                        <div className="f-quantity">
                          {[-1, 1]
                            .map((delta) => (
                              <form action={cartAction} key={delta}>
                                <Hidden
                                  locale={locale}
                                  operation={
                                    item.quantity + delta === 0
                                      ? "remove"
                                      : "quantity"
                                  }
                                />
                                <input
                                  type="hidden"
                                  name="item"
                                  value={item.id}
                                />
                                <input
                                  type="hidden"
                                  name="quantity"
                                  value={item.quantity + delta}
                                />
                                <Submit
                                  disabled={
                                    delta > 0 &&
                                    item.quantity >= MAX_CART_QUANTITY
                                  }
                                  label={`${delta < 0 ? (ar ? "تقليل" : "Decrease") : ar ? "زيادة" : "Increase"} ${item.title}`}
                                >
                                  {delta < 0 ? "−" : "+"}
                                </Submit>
                              </form>
                            ))
                            .reduce<React.ReactNode[]>(
                              (all, button, i) =>
                                i === 0
                                  ? [
                                      button,
                                      <span
                                        key="quantity"
                                        aria-label={ar ? "الكمية" : "Quantity"}
                                      >
                                        {item.quantity}
                                      </span>,
                                    ]
                                  : [...all, button],
                              [],
                            )}
                        </div>
                      </td>
                      <td>{money(item.total, cart.currency_code, locale)}</td>
                      <td>
                        <form action={cartAction}>
                          <Hidden locale={locale} operation="remove" />
                          <input type="hidden" name="item" value={item.id} />
                          <Submit
                            className="f-remove"
                            label={`${ar ? "إزالة" : "Remove"} ${item.title}`}
                          >
                            ×
                          </Submit>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="f-cart-bottom">
              <div>
                <a className="f-btn f-outline-dark" href={`/${locale}/shop`}>
                  {ar ? "متابعة التسوّق" : "Continue shopping"}
                </a>
                <h2 className="f-coupon-heading">
                  {ar ? "رمز الخصم" : "Coupon"}
                </h2>
                <p>
                  {ar
                    ? "أدخل رمز الخصم إن كان لديك."
                    : "Enter your coupon code if you have one."}
                </p>
                <form action={cartAction} className="f-inline-form">
                  <Hidden locale={locale} operation="coupon" />
                  <label>
                    <span className="sr-only">
                      {ar ? "رمز الخصم" : "Coupon code"}
                    </span>
                    <input
                      name="coupon"
                      placeholder={ar ? "رمز الخصم" : "Coupon code"}
                      maxLength={80}
                    />
                  </label>
                  <Submit className="f-btn">
                    {ar ? "تطبيق" : "Apply coupon"}
                  </Submit>
                </form>
                {(cart.promotions || [])
                  .filter((p) => !p.is_automatic && p.code)
                  .map((p) => (
                    <form
                      key={p.id}
                      action={cartAction}
                      className="f-inline-form"
                    >
                      <Hidden locale={locale} operation="coupon" />
                      <input type="hidden" name="coupon" value="" />
                      <p>
                        {ar ? "الرمز المطبّق:" : "Applied code:"}{" "}
                        <bdi>{p.code}</bdi>
                      </p>
                      <Submit className="f-btn f-outline-dark">
                        {ar ? "إزالة الرمز" : "Remove coupon"}
                      </Submit>
                    </form>
                  ))}
              </div>
              <div className="f-cart-summary">
                <h2>{ar ? "إجمالي السلّة" : "Cart totals"}</h2>
                <Totals cart={cart} locale={locale} />
                <p>
                  {ar
                    ? "تُحسب خيارات الشحن والضرائب وفق العنوان في الخطوة التالية."
                    : "Shipping options and taxes are calculated from your address at the next step."}
                </p>
                <a className="f-btn" href={`/${locale}/checkout`}>
                  {ar ? "المتابعة للدفع" : "Proceed to checkout"}
                </a>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
async function Checkout({
  cart,
  locale,
}: {
  cart: Cart | null;
  locale: Locale;
}) {
  const ar = locale === "ar";
  if (!cart?.items.length) return <CartPage cart={cart} locale={locale} />;
  let shipping: { id: string; name: string; amount: number }[] = [];
  let countries: CheckoutCountry[] = [];
  let countryError = false,
    shippingError = false,
    quoteUnavailable = false;
  try {
    countries = await checkoutCountries(cart);
  } catch {
    countryError = true;
  }
  if (cart.shipping_address?.address_1) {
    try {
      const quotes = await shippingQuotes(cart);
      shipping = quotes.options;
      quoteUnavailable = quotes.unavailable > 0;
    } catch {
      shippingError = true;
    }
  }
  const revision = checkoutRevision(cart);
  const selected = cart.shipping_methods?.[0]?.shipping_option_id;
  const confirmed =
    cart.metadata?.checkout_delivery_revision === revision &&
    shipping.some(
      (o) =>
        o.id === selected && o.amount === cart.shipping_methods?.[0]?.amount,
    );
  return (
    <CheckoutFormsProvider>
      <section className="f-section">
        <div className="f-container f-checkout">
          <div>
            <h2>{ar ? "تفاصيل التوصيل" : "Delivery details"}</h2>
            {countryError && (
              <p role="alert">
                {ar
                  ? "تعذّر تحميل الدول المتاحة. حدّث الصفحة للمحاولة مجدداً."
                  : "Available countries could not be loaded. Reload to retry."}
              </p>
            )}
            <CheckoutAddressForm
              key={cart.id}
              locale={locale}
              countries={countries}
              initial={{
                ...cart.shipping_address,
                email: cart.email || "",
                country_code:
                  cart.shipping_address?.country_code ||
                  countries[0]?.iso_2 ||
                  "",
              }}
            />
          </div>
          <div>
            <h2>{ar ? "طلبك" : "Your order"}</h2>
            <div className="f-panel">
              <table className="f-order-table">
                <thead>
                  <tr>
                    <th>{ar ? "المنتج" : "Product"}</th>
                    <th>{ar ? "الإجمالي" : "Total"}</th>
                  </tr>
                </thead>
                <tbody>
                  {cart.items.map((i) => (
                    <tr key={i.id}>
                      <td>
                        {i.product_title || i.title} × {i.quantity}
                      </td>
                      <td>{money(i.total, cart.currency_code, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Totals cart={cart} locale={locale} />
              <h3>{ar ? "التوصيل" : "Delivery"}</h3>
              {shipping.length ? (
                <CheckoutShippingForm
                  key={revision}
                  locale={locale}
                  currency={cart.currency_code}
                  options={shipping}
                  revision={revision}
                  selected={selected}
                  confirmed={confirmed}
                />
              ) : (
                <p role={shippingError ? "alert" : undefined}>
                  {shippingError
                    ? ar
                      ? "تعذّر تحميل التوصيل. حدّث الصفحة للمحاولة مجدداً."
                      : "Delivery options could not be loaded. Reload to retry."
                    : cart.shipping_address?.address_1
                      ? ar
                        ? "لا تتوفر طرق توصيل لهذا العنوان والسلّة حالياً. راجع العنوان أو تواصل معنا."
                        : "No delivery methods are available for this address and cart. Check your address or contact us."
                      : ar
                        ? "احفظ العنوان لعرض طرق الشحن المتاحة."
                        : "Save your address to see available shipping methods."}
                </p>
              )}
              {quoteUnavailable && (
                <p role="alert">
                  {ar
                    ? "تعذّر تسعير بعض طرق التوصيل. حدّث الصفحة لإعادة المحاولة."
                    : "Some delivery methods could not be priced. Reload to retry."}
                </p>
              )}
              <h3>{ar ? "الدفع" : "Payment"}</h3>
              <p>
                {ar
                  ? "لم تُفعّل بوابة الدفع بعد. لا تُدخل بيانات بطاقتك؛ لن يتم إنشاء طلب أو خصم مبلغ."
                  : "Payment is not enabled yet. Do not enter card details; no order will be placed and no money charged."}
              </p>
              <button className="f-btn" disabled>
                {ar ? "إتمام الطلب — غير متاح" : "Place order — unavailable"}
              </button>
            </div>
          </div>
        </div>
      </section>
    </CheckoutFormsProvider>
  );
}

export async function FurniStorefront({
  locale,
  page = "",
  query = {},
}: {
  locale: Locale;
  page?: string;
  query?: Record<string, string | undefined>;
}) {
  const ar = locale === "ar";
  const identity = await brandSettings();
  const content = await storefrontContent();
  const showcase = Array.from(
    { length: Number(content.slide_count) },
    (_, i) => {
      const key = `slide_${i + 1}_`;
      return {
        name: content[key + "name_en"],
        ar: content[key + "name_ar"],
        src: content[key + "image"],
        heroSrc: content[key + "hero_image"],
        background: content[key + "background"],
        alt: content[key + "alt_en"],
        altAr: content[key + "alt_ar"],
      };
    },
  );
  const policyNames: Record<string, [string, string]> = {
    privacy: ["Privacy policy", "سياسة الخصوصية"],
    terms: ["Terms", "الشروط"],
    shipping: ["Shipping policy", "سياسة الشحن"],
    returns: ["Returns policy", "سياسة الإرجاع"],
  };
  if (policyNames[page] && !content[`${page}_${locale}`]) notFound();
  const navigation = content.navigation
    .split(",")
    .map((key) => (key === "home" ? "" : key));
  const storeName = identity[ar ? "name_ar" : "name_en"];
  let products: Product[] = [];
  let cart: Cart | null = null;
  let connectionError = false;
  try {
    cart = await currentCart();
  } catch {
    connectionError = true;
  }
  if (["", "shop", "product", "cart", "checkout"].includes(page))
    try {
      products = await catalog();
    } catch {
      connectionError = true;
    }
  if (page === "")
    products.sort(
      (a, b) => Number(Boolean(b.thumbnail)) - Number(Boolean(a.thumbnail)),
    );
  if (cart && products.length)
    for (const item of cart.items) {
      const product = products.find((p) => p.id === item.product_id);
      if (product) {
        item.thumbnail = product.thumbnail;
        item.product_title =
          (ar ? product.metadata?.title_ar : product.metadata?.title_en) ||
          product.title;
      }
    }
  const collectionProduct = products.find(
    (p) => p.collection?.handle === query.collection,
  );
  const title =
    page === "account"
      ? ar
        ? "حسابي"
        : "My account"
      : page === "shop" && collectionProduct
        ? collectionTitle(collectionProduct, locale)
        : page === ""
          ? content[`home_title_${locale}`]
          : page === "cart"
            ? ar
              ? "السلّة"
              : "Cart"
            : page === "checkout"
              ? ar
                ? "إتمام الشراء"
                : "Checkout"
              : page === "product"
                ? ar
                  ? "تفاصيل المنتج"
                  : "Product details"
                : page === "article"
                  ? ar
                    ? "من المجلّة"
                    : "From the journal"
                  : page === "thankyou"
                    ? ar
                      ? "حالة الطلب"
                      : "Order status"
                    : labels[locale][routes.indexOf(page)] || "bubbles";
  const selected = products.find((p) => p.handle === query.handle);
  if (page === "product" && !selected && !connectionError) notFound();
  if (
    page === "shop" &&
    query.collection &&
    !products.some((p) => p.collection?.handle === query.collection) &&
    !connectionError
  )
    notFound();
  const languageQuery = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value && key !== "handle") languageQuery.set(key, value);
  // Legacy product links also keep their handle; canonical product routes encode it in the path.
  if (page === "product" && query.handle)
    languageQuery.set("handle", query.handle);
  languageQuery.set("lang", ar ? "en" : "ar");
  return (
    <div className="furni">
      <a className="skip-link" href="#f-main">
        {ar ? "انتقل إلى المحتوى" : "Skip to content"}
      </a>
      <div className="f-preview">
        {ar
          ? "متجر تطويري — كتالوج وسلّة Medusa متصلان. الدفع غير متاح."
          : "Development store — Medusa catalog & cart connected. Payment unavailable."}
      </div>
      <header className="f-header">
        <div className="f-container f-navbar">
          <a className="f-logo" dir="ltr" href={`/${locale}`}>
            <img
              src={identity.logo_light || identity.logo}
              alt={storeName}
              width={160}
              height={34}
            />
          </a>
          <nav
            className="f-desktop-nav"
            aria-label={ar ? "التنقّل الرئيسي" : "Main navigation"}
          >
            {navigation.map((r) => (
              <a
                key={r}
                href={`/${locale}${r ? `/${r}` : ""}`}
                aria-current={page === r ? "page" : undefined}
              >
                {labels[locale][routes.indexOf(r)]}
              </a>
            ))}
          </nav>
          <div className="f-nav-actions">
            <a href={`?${languageQuery}`} lang={ar ? "en" : "ar"}>
              {ar ? "English" : "العربية"}
            </a>
            <a
              href={`/${locale}/account`}
              aria-label={ar ? "الحساب" : "Account"}
            >
              <UserRound aria-hidden="true" />
            </a>
            <a
              href={`/${locale}/cart`}
              aria-label={ar ? "سلّة المشتريات" : "Shopping cart"}
            >
              <ShoppingBag aria-hidden="true" />
              <span className="f-cart-count">
                {cart?.items.reduce((n, i) => n + i.quantity, 0) || 0}
              </span>
            </a>
          </div>
          <details className="f-mobile-nav">
            <summary>{ar ? "القائمة" : "Menu"}</summary>
            <nav aria-label={ar ? "قائمة الهاتف" : "Mobile navigation"}>
              {navigation.map((r) => (
                <a key={r} href={`/${locale}${r ? `/${r}` : ""}`}>
                  {labels[locale][routes.indexOf(r)]}
                </a>
              ))}
            </nav>
          </details>
        </div>
      </header>
      <main id="f-main">
        <HeroMedia
          products={showcase}
          ar={ar}
          enabled={["", "shop", "about", "blog", "contact"].includes(page)}
        >
          <div className="f-intro">
            <h1>{policyNames[page]?.[ar ? 1 : 0] || title}</h1>
            {["", "shop", "about", "blog", "contact"].includes(page) && (
              <>
                <p>{content[`hero_description_${locale}`]}</p>
                <div className="f-buttons">
                  <a href={`/${locale}/shop`} className="f-btn f-apricot">
                    {content[`primary_cta_${locale}`]}
                  </a>
                  <a
                    href={`/${locale}/about`}
                    className="f-btn f-white-outline"
                  >
                    {content[`secondary_cta_${locale}`]}
                  </a>
                </div>
              </>
            )}
          </div>
        </HeroMedia>
        {policyNames[page] && (
          <section className="f-section">
            <article
              className="f-container"
              style={{
                maxWidth: 900,
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
              }}
            >
              {content[`${page}_${locale}`]}
            </article>
          </section>
        )}
        <div className="f-container">
          {page === "shop" && products.some((p) => !p.thumbnail) && (
            <Reference ar={ar} />
          )}
          {(connectionError || (page !== "account" && query.error)) && (
            <p role="alert" className="f-message">
              {(page === "cart" &&
                !connectionError &&
                cartFeedback(ar, query.error)) ||
                (ar
                  ? "تعذّر إتمام العملية. تحقّق من اتصال المتجر والكمية أو الرمز وأعد المحاولة."
                  : "The request could not be completed. Check the store connection, quantity or coupon and try again.")}
            </p>
          )}
          {page !== "account" && query.saved && (
            <p role="status" className="f-message">
              {(page === "cart" && cartFeedback(ar, undefined, query.saved)) ||
                (ar
                  ? "حُفظت التفاصيل وأُعيد حساب سلّتك."
                  : "Details saved and your cart recalculated.")}
            </p>
          )}
        </div>
        {page === "" && (
          <>
            <Products products={products} locale={locale} intro />
            <Why ar={ar} />
            <Help ar={ar} locale={locale} />
            <div className="f-container f-popular">
              {products.slice(0, 3).map((p, i) => (
                <article key={p.id}>
                  <img
                    src={mediaUrl(p.thumbnail) || brand("image-pending.svg")}
                    alt=""
                    loading="lazy"
                  />
                  <div>
                    <h3>
                      {(ar ? p.metadata?.title_ar : p.metadata?.title_en) ||
                        p.title}
                    </h3>
                    <p>
                      {ar
                        ? "اكتشف المنتج وتفاصيله."
                        : "Discover this product and its details."}
                    </p>
                    <a
                      href={`/${locale}/products/${encodeURIComponent(p.handle)}`}
                    >
                      {ar ? "اقرأ المزيد" : "Read more"}
                    </a>
                  </div>
                </article>
              ))}
            </div>
            <ProductSwiper ar={ar} products={showcase} />
            <Journal locale={locale} />
          </>
        )}
        {page === "shop" && (
          <ShopListing products={products} locale={locale} query={query} />
        )}
        {page === "about" && (
          <>
            <Why ar={ar} />
            <section className="f-section">
              <div className="f-container">
                <h2>
                  {ar ? "قصّتنا قيد الكتابة" : "Our story is taking shape"}
                </h2>
                <p>
                  {ar
                    ? "نعمل على تجهيز bubbles. تُضاف قصة العلامة وأعضاء الفريق بعد اعتماد المحتوى، بدل عرض أشخاص وهميين."
                    : "We are preparing bubbles. The approved brand story and real team will be added here, rather than presenting fictional staff."}
                </p>
                <Help ar={ar} locale={locale} />
              </div>
            </section>
            <ProductSwiper ar={ar} products={showcase} />
          </>
        )}
        {page === "blog" && (
          <>
            <Journal locale={locale} />
            <ProductSwiper ar={ar} products={showcase} />
          </>
        )}
        {page === "article" && (
          <section className="f-section">
            <article className="f-container f-article">
              <img
                src={brand(
                  journalImages[
                    Math.min(
                      2,
                      Math.max(0, Math.trunc(Number(query.story)) || 0),
                    )
                  ],
                )}
                alt={
                  ar
                    ? "صورة من مجموعة bubbles"
                    : "bubbles collection editorial image"
                }
              />
              <h2>
                {
                  articles[
                    Math.min(
                      2,
                      Math.max(0, Math.trunc(Number(query.story)) || 0),
                    )
                  ][ar ? 1 : 0]
                }
              </h2>
              <p>
                {ar
                  ? "مسودة تحريرية لتخطيط المجلّة. سيُضاف المحتوى المعتمد ونصائح العناية بالمنتجات قبل الإطلاق."
                  : "Editorial draft for the journal layout. Approved stories and product-care guidance will be added before launch."}
              </p>
              <a href={`/${locale}/blog`}>
                {ar ? "العودة للمجلّة" : "Back to journal"}
              </a>
            </article>
          </section>
        )}
        {page === "contact" && (
          <section className="f-section">
            <div className="f-container f-contact">
              <div className="f-contact-info">
                {[MapPin, Mail, Phone].map((Icon, i) => (
                  <div key={i}>
                    <Icon aria-hidden="true" />
                    <p>
                      {[
                        identity[ar ? "address_ar" : "address_en"],
                        identity.email,
                        identity.phone,
                      ][i] || (ar ? "لم يُضف بعد" : "Not provided yet")}
                    </p>
                  </div>
                ))}
              </div>
              <div className="f-address">
                <label>
                  {ar ? "الاسم الأول" : "First name"}
                  <input disabled />
                </label>
                <label>
                  {ar ? "اسم العائلة" : "Last name"}
                  <input disabled />
                </label>
                <label className="f-full">
                  {ar ? "البريد الإلكتروني" : "Email"}
                  <input type="email" disabled />
                </label>
                <label className="f-full">
                  {ar ? "رسالتك" : "Message"}
                  <textarea rows={5} disabled />
                </label>
                <p className="f-full">
                  {ar
                    ? "نموذج التواصل غير متصل بخدمة الإرسال بعد."
                    : "The contact form is not connected to a delivery service yet."}
                </p>
                <button className="f-btn" disabled>
                  {ar ? "إرسال — غير متاح" : "Send message — unavailable"}
                </button>
              </div>
            </div>
          </section>
        )}
        {page === "cart" && <CartPage cart={cart} locale={locale} />}
        {page === "checkout" && <Checkout cart={cart} locale={locale} />}
        {page === "product" && (
          <section className="f-section">
            <div className="f-container">
              {selected ? (
                <div className="f-detail">
                  <div>
                    <img
                      className="f-detail-image"
                      src={
                        mediaUrl(selected.thumbnail) ||
                        brand("image-pending.svg")
                      }
                      alt={
                        selected.thumbnail
                          ? selected.title
                          : ar
                            ? "صورة المنتج غير متاحة بعد"
                            : "Product photograph pending"
                      }
                    />
                    {!selected.thumbnail && <Reference ar={ar} />}
                    <div className="f-product-gallery">
                      {selected.images
                        ?.filter((image) => image.url !== selected.thumbnail)
                        .map((image, index) => (
                          <img
                            key={image.id}
                            src={mediaUrl(image.url) || undefined}
                            alt={`${selected.title} · ${index + 2}`}
                            loading="lazy"
                          />
                        ))}
                    </div>
                  </div>
                  <div>
                    <nav
                      aria-label={ar ? "مسار الصفحة" : "Breadcrumb"}
                      className="f-breadcrumb"
                    >
                      <a href={`/${locale}/shop`}>{ar ? "المتجر" : "Shop"}</a>
                      {selected.collection && (
                        <>
                          {" "}
                          /{" "}
                          <a
                            href={`/${locale}/collections/${selected.collection.handle}`}
                          >
                            {collectionTitle(selected, locale)}
                          </a>
                        </>
                      )}
                    </nav>
                    <h2>{titleOf(selected, locale)}</h2>
                    <p>
                      {(ar
                        ? selected.metadata?.description_ar
                        : selected.metadata?.description_en) ||
                        selected.description}
                    </p>
                    <ProductOptions product={selected} locale={locale} />
                    <details className="f-product-disclosure">
                      <summary>
                        {ar
                          ? "عن هذا المنتج التجريبي"
                          : "About this development product"}
                      </summary>
                      <p>
                        {ar
                          ? "معلومات الكتالوج تجريبية. المكوّنات والمواصفات وصور المنتجات النهائية مطلوبة قبل الإطلاق."
                          : "This is a seeded development product. Approved ingredients, specifications and final product photography are required before launch."}
                      </p>
                    </details>
                  </div>
                </div>
              ) : (
                <p>{ar ? "المنتج غير متاح." : "Product unavailable."}</p>
              )}
            </div>
          </section>
        )}
        {page === "account" && (
          <CustomerAccount locale={locale} query={query} />
        )}
        {page === "thankyou" && (
          <section className="f-section">
            <div className="f-container f-empty">
              <ShoppingBag />
              <h2>{ar ? "لا يوجد طلب مؤكّد" : "No confirmed order"}</h2>
              <p>
                {ar
                  ? "لا نعرض تأكيدًا وهميًا. تُفعّل هذه الصفحة بعد ربط الدفع وإتمام طلب حقيقي."
                  : "We do not display a fictional order confirmation. This page will activate after payment and real order completion are connected."}
              </p>
              <a className="f-btn" href={`/${locale}/shop`}>
                {ar ? "متابعة التسوّق" : "Continue shopping"}
              </a>
            </div>
          </section>
        )}
      </main>
      <footer className="f-footer">
        <div className="f-container">
          <img
            className="f-footer-sofa"
            src={brand("skywash.webp")}
            loading="lazy"
            alt=""
          />
          <div className="f-subscribe">
            <h3>
              <Mail aria-hidden="true" />
              {ar ? "اشترك في النشرة" : "Subscribe to our newsletter"}
            </h3>
            <div className="f-inline-form">
              <input
                aria-label={ar ? "اسمك" : "Your name"}
                placeholder={ar ? "اسمك" : "Enter your name"}
                disabled
              />
              <input
                aria-label={ar ? "بريدك" : "Your email"}
                placeholder={ar ? "بريدك" : "Enter your email"}
                disabled
              />
              <button
                className="f-btn"
                disabled
                aria-label={
                  ar ? "الاشتراك غير متاح" : "Subscription unavailable"
                }
              >
                →
              </button>
            </div>
            <p>
              {ar
                ? "الاشتراكات غير مفعّلة بعد."
                : "Newsletter subscriptions are not enabled yet."}
            </p>
          </div>
          <div className="f-footer-links">
            <div>
              <a className="f-logo" dir="ltr" href={`/${locale}`}>
                <img
                  src={identity.logo}
                  alt={storeName}
                  width={180}
                  height={38}
                />
              </a>
              <p>{identity[ar ? "description_ar" : "description_en"]}</p>
              {identity.instagram && (
                <a href={identity.instagram} rel="noopener noreferrer">
                  Instagram
                </a>
              )}
            </div>
            {[
              ["shop", "about"],
              ["blog", "contact"],
              ["shop", "cart", "checkout"],
            ].map((group, i) => (
              <ul key={i}>
                {group.map((r) => (
                  <li key={r}>
                    <a href={`/${locale}/${r}`}>
                      {labels[locale][routes.indexOf(r)] ||
                        (r === "cart"
                          ? ar
                            ? "السلّة"
                            : "Cart"
                          : ar
                            ? "إتمام الشراء"
                            : "Checkout")}
                    </a>
                  </li>
                ))}
              </ul>
            ))}
          </div>
          <nav
            aria-label={ar ? "السياسات" : "Policies"}
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 24,
              paddingBlock: 24,
            }}
          >
            {Object.entries(policyNames)
              .filter(([key]) => content[`${key}_${locale}`])
              .map(([key, names]) => (
                <a key={key} href={`/${locale}/${key}`}>
                  {names[ar ? 1 : 0]}
                </a>
              ))}
          </nav>
          <div className="f-footer-bottom">
            <p>
              © {new Date().getUTCFullYear()} {storeName} ·{" "}
              {ar ? "قالب تطويري" : "Development template"}
            </p>
            <p>
              Furni by <a href="https://untree.co/">Untree.co</a> ·{" "}
              <a href="https://creativecommons.org/licenses/by/3.0/">
                CC BY 3.0
              </a>{" "}
              · {ar ? "معدّل" : "Adapted"}
            </p>
            <a href={`/${locale}/dev/components`}>
              {ar ? "مكوّنات المطوّرين" : "Developer components"}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
