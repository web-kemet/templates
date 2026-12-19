import { NativeIyzicoCheckout } from "./native-iyzico-checkout";
import { nativeIyzicoTestRequested } from "../lib/native-iyzico-policy";
import { NativeMoyasarCheckout } from "./native-moyasar-checkout";
import { nativeMoyasarTestRequested } from "../lib/native-moyasar-policy";
import { NativeStripeCheckout } from "./native-stripe-checkout";
import { nativeStripeTestRequested } from "../lib/native-stripe-policy";
import { AddToCartForm } from "./add-to-cart-form";
import { paymentCheckoutEnabled } from "../lib/payment-checkout";
import { BlogArticle } from "./blog-article";
import { BlogJournal } from "./blog-journal";
import { blogPost } from "../lib/blog";
import { storefrontContent } from "../lib/content";
import { brandSettings } from "../lib/brand";
import { cartFeedback, MAX_CART_QUANTITY } from "../lib/cart-validation";
import { mediaUrl } from "../lib/commerce";
import {
  currentCustomer,
  customerToken,
  customerAddresses,
} from "../lib/customer";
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
  CheckoutPaymentForm,
  CheckoutFormsProvider,
  CheckoutAddressForm,
  SavedCheckoutAddressForm,
  CheckoutShippingForm,
} from "./checkout-forms";
import {
  checkoutCountries,
  checkoutDisplayedPriceRevision,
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
        <AddToCartForm locale={locale}>
          <input type="hidden" name="variant" value={variant.id} />
          <Submit
            label={`${ar ? "أضف إلى السلة" : "Add to cart"}: ${name}`}
            className="f-plus"
            disabled={!available(variant)}
          >
            <Plus aria-hidden="true" />
          </Submit>
        </AddToCartForm>
      )}
    </article>
  );
}
function Products({
  products,
  locale,
  intro = false,
  content,
}: {
  products: Product[];
  locale: Locale;
  intro?: boolean;
  content?: Record<string, string>;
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
              {content?.[`products_title_${locale}`] ||
                (ar
                  ? "تفاصيل بسيطة.\nلحظات كل يوم."
                  : "Simple details.\nEveryday moments.")}
            </h2>
            <p>{content?.[`products_body_${locale}`]}</p>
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
              ` · ${
                groups.find((p) => p.collection?.handle === view.collection)
                  ? collectionTitle(
                      groups.find(
                        (p) => p.collection?.handle === view.collection,
                      )!,
                      locale,
                    )
                  : view.collection
              }`}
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
function Features({
  ar,
  content,
}: {
  ar: boolean;
  content: Record<string, string>;
}) {
  const icons = [Truck, ShoppingBag, LifeBuoy, RefreshCcw];
  const locale = ar ? "ar" : "en";
  const titles = icons.map(
    (_, i) => content[`feature_${i + 1}_title_${locale}`],
  );
  const bodies = icons.map(
    (_, i) => content[`feature_${i + 1}_body_${locale}`],
  );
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
function Why({
  ar,
  content,
}: {
  ar: boolean;
  content: Record<string, string>;
}) {
  const locale = ar ? "ar" : "en";
  return (
    <section className="f-section">
      <div className="f-container f-why">
        <div>
          <h2>{content[`why_title_${locale}`]}</h2>
          <p>{content[`why_body_${locale}`]}</p>
          <Features ar={ar} content={content} />
        </div>
        <div className="f-why-image">
          <img
            src={content.why_image}
            loading="lazy"
            alt={content[`why_alt_${locale}`]}
          />
        </div>
      </div>
    </section>
  );
}
function Help({
  ar,
  locale,
  content,
}: {
  ar: boolean;
  locale: Locale;
  content: Record<string, string>;
}) {
  return (
    <section className="f-section">
      <div className="f-container f-help">
        <div className="f-collage">
          <img
            src={content.help_image}
            loading="lazy"
            alt={content[`help_alt_${locale}`]}
          />
          <img src={content.help_image_2} loading="lazy" alt="" />
          <img src={content.help_image_3} loading="lazy" alt="" />
        </div>
        <div>
          <h2>{content[`help_title_${locale}`]}</h2>
          <p>{content[`help_body_${locale}`]}</p>
          <ul className="f-list">
            {content[`help_points_${locale}`]
              .split("\n")
              .filter(Boolean)
              .map((point, i) => (
                <li key={i}>{point}</li>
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
              <table className="f-cart-table" role="table">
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
                      <th key={t} scope="col">
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cart.items.map((item, i) => (
                    <tr key={item.id} role="row">
                      <td className="f-cart-image" role="cell">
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
                      <td className="f-cart-product" role="cell">
                        <h2>{item.product_title || item.title}</h2>
                        <small dir="ltr">{item.variant_title}</small>
                      </td>
                      <td data-label={ar ? "السعر" : "Price"} role="cell">
                        {money(item.unit_price, cart.currency_code, locale)}
                      </td>
                      <td data-label={ar ? "الكمية" : "Quantity"} role="cell">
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
                      <td data-label={ar ? "الإجمالي" : "Total"} role="cell">
                        {money(item.total, cart.currency_code, locale)}
                      </td>
                      <td className="f-cart-remove" role="cell">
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
  const merchantMode = process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true";
  let selectedGateway: string | null = null;
  if (merchantMode)
    try {
      const setup = await store<{ enabled: boolean; gateway: string | null }>(
        "/merchant-checkout/config",
      );
      if (setup.enabled) selectedGateway = setup.gateway;
    } catch {}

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
  let savedAddresses: { id: string; label: string }[] = [];
  let savedAddressError = false;
  try {
    const customer = await currentCustomer(),
      token = await customerToken();
    if (customer && token) {
      const addresses = await customerAddresses(token);
      savedAddresses = addresses
        .filter((a) => countries.some((c) => c.iso_2 === a.country_code))
        .map((a) => ({
          id: a.id,
          label: [
            a.address_name,
            a.address_1,
            a.city,
            a.country_code.toUpperCase(),
          ]
            .filter(Boolean)
            .join(" · "),
        }));
    }
  } catch {
    savedAddressError = true;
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
            {savedAddressError && (
              <p role="alert">
                {ar
                  ? "تعذّر تحميل العناوين المحفوظة. يمكنك إدخال العنوان يدوياً."
                  : "Saved addresses could not be loaded. You can enter an address manually."}
              </p>
            )}
            {savedAddresses.length > 0 && (
              <SavedCheckoutAddressForm
                locale={locale}
                addresses={savedAddresses}
              />
            )}
            <CheckoutAddressForm
              key={cart.id + JSON.stringify(cart.shipping_address) + cart.email}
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
              {merchantMode && !selectedGateway && (
                <p role="status">
                  {ar
                    ? "الدفع التجريبي معطل حالياً. تواصل مع المتجر قبل بدء دفعة جديدة."
                    : "Merchant test checkout is currently disabled. Contact the store before starting a new payment."}
                </p>
              )}
              {nativeIyzicoTestRequested(process.env) &&
                (!merchantMode || selectedGateway === "iyzico") && (
                  <NativeIyzicoCheckout
                    key={`iyzico:${revision}:${checkoutDisplayedPriceRevision(cart)}`}
                    locale={locale}
                    revision={revision}
                    priceRevision={checkoutDisplayedPriceRevision(cart)}
                    confirmed={confirmed}
                  />
                )}
              {nativeMoyasarTestRequested(process.env) &&
                (!merchantMode || selectedGateway === "moyasar") && (
                  <NativeMoyasarCheckout
                    key={`moyasar:${revision}:${checkoutDisplayedPriceRevision(cart)}`}
                    locale={locale}
                    revision={revision}
                    priceRevision={checkoutDisplayedPriceRevision(cart)}
                    confirmed={confirmed}
                  />
                )}
              {nativeStripeTestRequested(process.env) &&
                (!merchantMode || selectedGateway === "stripe") && (
                  <NativeStripeCheckout
                    key={`${revision}:${checkoutDisplayedPriceRevision(cart)}`}
                    locale={locale}
                    revision={revision}
                    priceRevision={checkoutDisplayedPriceRevision(cart)}
                    confirmed={confirmed}
                  />
                )}
              {((!nativeStripeTestRequested(process.env) &&
                !nativeMoyasarTestRequested(process.env) &&
                !nativeIyzicoTestRequested(process.env)) ||
                (paymentCheckoutEnabled() &&
                  (!merchantMode || selectedGateway === "nowpayments"))) && (
                <CheckoutPaymentForm
                  locale={locale}
                  revision={revision}
                  priceRevision={checkoutDisplayedPriceRevision(cart)}
                  confirmed={confirmed}
                  enabled={paymentCheckoutEnabled()}
                />
              )}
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
  const article = page === "article" ? await blogPost(query.slug || "") : null;
  if (page === "article" && !article) notFound();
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
        handle: content[key + "product"],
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
  if (
    ["", "shop", "product", "cart", "checkout"].includes(page) ||
    showcase.some((p) => p.handle)
  )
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
  const featured = content.featured_handles
    ? content.featured_handles.split(",").flatMap((handle) => {
        const p = products.find((p) => p.handle === handle);
        return p ? [p] : [];
      })
    : products;
  const homeSections = content.home_sections.split(",");
  const resolvedShowcase = showcase.map((item) => ({
    ...item,
    targetAvailable:
      !item.handle || products.some((p) => p.handle === item.handle),
  }));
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
          products={resolvedShowcase}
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
            {homeSections.includes("products") && (
              <Products
                products={featured}
                locale={locale}
                intro
                content={content}
              />
            )}
            {homeSections.includes("why") && <Why ar={ar} content={content} />}
            {homeSections.includes("help") && (
              <Help ar={ar} locale={locale} content={content} />
            )}
            {homeSections.includes("popular") && (
              <div className="f-container f-popular">
                {featured.slice(0, 3).map((p, i) => (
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
            )}
            {homeSections.includes("showcase") && (
              <ProductSwiper ar={ar} products={resolvedShowcase} />
            )}
            {homeSections.includes("journal") && (
              <BlogJournal locale={locale} home />
            )}
          </>
        )}
        {page === "shop" && (
          <ShopListing products={products} locale={locale} query={query} />
        )}
        {page === "about" && (
          <>
            <Why ar={ar} content={content} />
            <section className="f-section">
              <div className="f-container">
                <h2>{content[`about_title_${locale}`]}</h2>
                <p>{content[`about_body_${locale}`]}</p>
                <Help ar={ar} locale={locale} content={content} />
              </div>
            </section>
            <ProductSwiper ar={ar} products={resolvedShowcase} />
          </>
        )}
        {page === "blog" && (
          <>
            <BlogJournal
              locale={locale}
              page={Math.max(
                1,
                Math.min(8334, Math.trunc(Number(query.page) || 1)),
              )}
            />
            <ProductSwiper ar={ar} products={resolvedShowcase} />
          </>
        )}
        {page === "article" && article && (
          <BlogArticle article={article} locale={locale} />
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
            {[1, 2, 3]
              .map((i) =>
                content[`footer_links_${i}`].split(",").filter(Boolean),
              )
              .filter((group) => group.length > 0)
              .map((group, i) => (
                <ul key={i}>
                  {group.map((r) => (
                    <li key={r}>
                      <a href={`/${locale}${r === "home" ? "" : `/${r}`}`}>
                        {(r === "home"
                          ? labels[locale][0]
                          : r === "account"
                            ? ar
                              ? "الحساب"
                              : "Account"
                            : labels[locale][routes.indexOf(r)]) ||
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
              {content[`footer_note_${locale}`]}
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
