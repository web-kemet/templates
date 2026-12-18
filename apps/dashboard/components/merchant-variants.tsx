import {
  stockLocations,
  defaultCurrency,
  priceCurrencies,
  type AdminProduct,
  type AdminVariant,
  type StockLocation,
} from "../lib/medusa-admin";
import { simplePrices, currencyStep } from "../lib/merchant-validation";
import {
  editVariant,
  addOptionValue,
  createVariant,
  removeVariant,
  setVariantStock,
} from "../lib/variant-actions";
import { MerchantSubmit } from "./merchant-submit";
type Locale = "ar" | "en";
function Fields({
  locale,
  product,
  variant,
}: {
  locale: Locale;
  product: string;
  variant?: string;
}) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="product" value={product} />
      {variant && <input type="hidden" name="variant" value={variant} />}
    </>
  );
}
function Stock({
  variant,
  product,
  locale,
  locations,
}: {
  variant: AdminVariant;
  product: string;
  locale: Locale;
  locations: StockLocation[] | null;
}) {
  const ar = locale === "ar";
  const item = variant.inventory_items?.[0];
  if (
    !variant.manage_inventory ||
    variant.inventory_items?.length !== 1 ||
    item?.required_quantity !== 1
  )
    return (
      <p>
        {ar
          ? "تعديل مخزون الخيارات غير المتتبّعة أو المركّبة غير مدعوم هنا."
          : "Stock editing for untracked or multi-item/bundle variants is not supported here."}
      </p>
    );
  return (
    <div className="m-variant-stock">
      <h3>{ar ? "المخزون حسب الموقع" : "Stock by location"}</h3>
      <p className="m-help">
        {ar
          ? "أدخل الرصيد الفعلي، وليس مقدار الزيادة. لا يمكن خفضه دون المحجوز. المخزون قد يكون مشتركًا؛ يُحسب المتاح للمتجر وفق ارتباط قناة المبيعات بالموقع."
          : "Set the actual on-hand count, not a delta. It cannot be lower than reservations. Inventory may be shared; storefront availability depends on sales-channel/location links."}
      </p>
      {locations === null ? (
        <p role="alert">
          {ar
            ? "تعذّر تحميل مواقع المخزون."
            : "Stock locations could not be loaded."}
        </p>
      ) : !locations.length ? (
        <p>{ar ? "لا توجد مواقع مخزون." : "No stock locations available."}</p>
      ) : (
        <div
          className="m-table-scroll"
          role="region"
          tabIndex={0}
          aria-label={ar ? "مخزون الخيار" : "Variant stock"}
        >
          <table>
            <thead>
              <tr>
                {(ar
                  ? ["الموقع", "الرصيد", "المحجوز", "المتاح", "تعيين الرصيد"]
                  : [
                      "Location",
                      "On hand",
                      "Reserved",
                      "Available",
                      "Set on hand",
                    ]
                ).map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {locations.map((location) => {
                const level = item.inventory?.location_levels.find(
                  (l) => l.location_id === location.id,
                );
                return (
                  <tr key={location.id}>
                    <td>{location.name}</td>
                    <td>
                      {level
                        ? new Intl.NumberFormat(locale).format(
                            level.stocked_quantity,
                          )
                        : "—"}
                    </td>
                    <td>
                      {level
                        ? new Intl.NumberFormat(locale).format(
                            level.reserved_quantity,
                          )
                        : "—"}
                    </td>
                    <td>
                      {level
                        ? new Intl.NumberFormat(locale).format(
                            level.available_quantity,
                          )
                        : "—"}
                    </td>
                    <td>
                      <form action={setVariantStock} className="m-stock-form">
                        <Fields
                          locale={locale}
                          product={product}
                          variant={variant.id}
                        />
                        <input
                          type="hidden"
                          name="location"
                          value={location.id}
                        />
                        <input
                          type="hidden"
                          name="expected"
                          value={level?.updated_at || "none"}
                        />
                        <input
                          type="hidden"
                          name="expected_stock"
                          value={level?.stocked_quantity || 0}
                        />
                        <input
                          type="hidden"
                          name="expected_reserved"
                          value={level?.reserved_quantity || 0}
                        />
                        <label>
                          {ar ? "الرصيد الجديد" : "New on-hand count"}
                          <input
                            type="number"
                            name="quantity"
                            min={Math.max(0, level?.reserved_quantity || 0)}
                            max={1000000}
                            step={1}
                            required
                            defaultValue={level?.stocked_quantity || 0}
                          />
                        </label>
                        <label className="m-check">
                          <input
                            type="checkbox"
                            name="confirm"
                            value="yes"
                            required
                          />
                          {ar ? "تأكيد الرصيد" : "Confirm count"}
                        </label>
                        <MerchantSubmit>
                          {ar ? "حفظ المخزون" : "Save stock"}
                        </MerchantSubmit>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
export async function MerchantVariants({
  product,
  locale,
}: {
  product: AdminProduct;
  locale: Locale;
}) {
  const ar = locale === "ar";
  let currency: string;
  try {
    currency = await defaultCurrency();
  } catch {
    return (
      <section className="m-panel">
        <h2>{ar ? "الأسعار والمخزون" : "Prices & stock"}</h2>
        <p role="alert">
          {ar
            ? "جهّز السوق الافتراضي أولاً."
            : "Configure a default market first."}{" "}
          <a href={`/${locale}/commerce`}>
            {ar ? "إعداد الأسواق" : "Market settings"}
          </a>
        </p>
      </section>
    );
  }
  const currencies = await priceCurrencies();
  let locations: StockLocation[] | null = null;
  try {
    locations = await stockLocations();
  } catch {}
  return (
    <section className="m-panel" id="variants">
      <h2>{ar ? "الخيارات والأسعار والمخزون" : "Variants, prices & stock"}</h2>
      <p>
        {ar
          ? "تعديلات الأسعار والمخزون تؤثّر مباشرة في المتجر. الإضافة والإزالة وتوسيع قيم الخيارات متاحة للمسودات فقط؛ ألغِ النشر أولًا."
          : "Price and stock changes affect the live store. Adding/removing variants or option values requires a draft; unpublish first."}
      </p>
      <p className="m-help">
        {ar
          ? "تدعم هذه الواجهة الأسعار الأساسية البسيطة بكل العملات الموجودة. الأسعار المشروطة أو المتدرجة وأبعاد الخيارات الجديدة غير مدعومة هنا. يمكن إضافة سعر بالعملة الافتراضية إلى خيارات المسودة."
          : "This interface edits simple base prices in existing currencies. Conditional/tiered pricing and new option dimensions are not supported here. Draft variants can receive a base price in the current default currency."}
      </p>
      <div className="m-variant-list">
        {product.variants.map((v) => {
          const editable = simplePrices(v.prices || []);
          return (
            <details className="m-variant" key={v.id} data-variant={v.id}>
              <summary>
                <bdi>{v.title}</bdi> · <bdi>{v.sku || v.id}</bdi>
              </summary>
              <form action={editVariant} className="m-variant-edit">
                <Fields locale={locale} product={product.id} variant={v.id} />
                <input type="hidden" name="currency" value={currency} />
                <div className="m-form-grid">
                  <label>
                    {ar ? "عنوان الخيار" : "Variant title"}
                    <input
                      name="title"
                      dir="auto"
                      defaultValue={v.title}
                      required
                      maxLength={100}
                    />
                  </label>
                  <label>
                    {ar ? "رمز المنتج" : "SKU"}
                    <input
                      name="sku"
                      defaultValue={v.sku || ""}
                      required
                      pattern="[a-zA-Z0-9ÇĞİÖŞÜçğıöşü_\-]+"
                      maxLength={100}
                      dir="ltr"
                    />
                  </label>
                  {editable ? (
                    <>
                      <input type="hidden" name="edit_prices" value="yes" />
                      {v.prices!.map((price) => (
                        <label key={price.id}>
                          {ar ? "السعر" : "Price"} ·{" "}
                          <bdi>{price.currency_code.toUpperCase()}</bdi>
                          <input
                            name={`price_${price.id}`}
                            type="number"
                            dir="ltr"
                            required
                            min={0}
                            max={1000000}
                            step={currencyStep(price.currency_code)}
                            defaultValue={price.amount}
                          />
                          <input
                            type="hidden"
                            name={`expected_${price.id}`}
                            value={price.amount}
                          />
                        </label>
                      ))}
                    </>
                  ) : !(v.prices || []).length && product.status === "draft" ? (
                    <>
                      <label className="m-check m-full">
                        <input
                          type="checkbox"
                          name="initialize_price"
                          value="yes"
                        />
                        {ar
                          ? `تعيين أول سعر بعملة ${currency.toUpperCase()} لهذا الخيار`
                          : `Set the first ${currency.toUpperCase()} price for this variant`}
                      </label>
                      <label>
                        {ar
                          ? `السعر الأولي (${currency.toUpperCase()})`
                          : `Initial price (${currency.toUpperCase()})`}
                        <input
                          name="price"
                          type="number"
                          dir="ltr"
                          min={0}
                          max={1000000}
                          step={currencyStep(currency)}
                          aria-describedby={`price-help-${v.id}`}
                        />
                        <small id={`price-help-${v.id}`}>
                          {ar
                            ? "اترك المربع دون تحديد لحفظ العنوان والرمز فقط. لا يُضاف مخزون أو يُنشر المنتج تلقائياً."
                            : "Leave the checkbox unchecked to save title/SKU only. This does not add stock or publish the product."}
                        </small>
                      </label>
                    </>
                  ) : (
                    <p className="m-full">
                      {ar
                        ? "السعر غير قابل للتعديل هنا: تسعير غير بسيط أو خيار منشور دون سعر. عنوان الخيار والرمز قابلان للتعديل."
                        : "Pricing is not editable here: advanced pricing or a published variant without a price. You may still edit title and SKU."}
                    </p>
                  )}
                  {editable &&
                    product.status === "draft" &&
                    currencies.some(
                      (c) => !v.prices?.some((p) => p.currency_code === c),
                    ) && (
                      <>
                        <label className="m-check m-full">
                          <input
                            type="checkbox"
                            name="add_currency_price"
                            value="yes"
                          />
                          {ar
                            ? "إضافة سعر بعملة سوق أخرى"
                            : "Add a base price in another market currency"}
                        </label>
                        <label>
                          {ar ? "عملة السعر الجديد" : "New price currency"}
                          <select name="new_currency" defaultValue="">
                            {" "}
                            <option value="" disabled>
                              {ar ? "اختر العملة" : "Choose currency"}
                            </option>
                            {currencies
                              .filter(
                                (c) =>
                                  !v.prices?.some((p) => p.currency_code === c),
                              )
                              .map((c) => (
                                <option key={c} value={c}>
                                  {c.toUpperCase()}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label>
                          {ar ? "السعر الجديد" : "New currency price"}
                          <input
                            type="number"
                            name="new_currency_price"
                            min="0"
                            max="1000000"
                            step="any"
                            dir="ltr"
                          />
                        </label>
                      </>
                    )}
                  <label className="m-check m-full">
                    <input
                      type="checkbox"
                      name="confirm"
                      value="yes"
                      required
                    />
                    {ar
                      ? "أؤكّد تعديل هذا الخيار وأسعاره"
                      : "I confirm this variant and price change"}
                  </label>
                </div>
                <MerchantSubmit>
                  {ar ? "حفظ الخيار والأسعار" : "Save variant & prices"}
                </MerchantSubmit>
              </form>
              <Stock
                variant={v}
                product={product.id}
                locale={locale}
                locations={locations}
              />
              {product.status === "draft" && product.variants.length > 1 && (
                <details className="m-variant-remove">
                  <summary>
                    {ar ? "إزالة هذا الخيار" : "Remove this variant"}
                  </summary>
                  <p>
                    {ar
                      ? "اكتب رمز الخيار للتأكيد. لا يمكن إزالة آخر خيار أو خيار عليه حجز."
                      : "Type its SKU to confirm. The last variant or a variant with reservations cannot be removed."}{" "}
                    <bdi>{v.sku || v.id}</bdi>
                  </p>
                  <form action={removeVariant}>
                    <Fields
                      locale={locale}
                      product={product.id}
                      variant={v.id}
                    />
                    <label>
                      {ar ? "تأكيد الرمز" : "Confirm SKU"}
                      <input
                        name="confirm_sku"
                        required
                        maxLength={100}
                        dir="ltr"
                      />
                    </label>
                    <MerchantSubmit className="m-button m-danger-button">
                      {ar ? "إزالة الخيار" : "Remove variant"}
                    </MerchantSubmit>
                  </form>
                </details>
              )}
            </details>
          );
        })}
      </div>
      {product.status === "draft" && (
        <div className="m-variant-create-grid">
          <section>
            <h3>{ar ? "إضافة قيمة خيار" : "Add an option value"}</h3>
            <p className="m-help">
              {ar
                ? "أضف قيمة (مثل 200 g) لبُعد موجود، ثم اخترها عند إنشاء الخيار. القيم غير المستخدمة لا تُحذف تلقائيًا."
                : "Add a value (such as 200 g) to an existing dimension, then select it when creating a variant. Unused values are not deleted automatically."}
            </p>
            <form action={addOptionValue} className="m-action-form">
              <Fields locale={locale} product={product.id} />
              <input type="hidden" name="currency" value={currency} />
              <label>
                {ar ? "البُعد" : "Dimension"}
                <select name="option" required>
                  {product.options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ar ? "القيمة الجديدة" : "New value"}
                <input name="value" dir="auto" required maxLength={100} />
              </label>
              <MerchantSubmit>
                {ar ? "إضافة القيمة" : "Add value"}
              </MerchantSubmit>
            </form>
          </section>
          <section>
            <h3>{ar ? "إضافة خيار منتج" : "Add a product variant"}</h3>
            <p className="m-help">
              {ar
                ? `خيار متتبّع المخزون، دون رصيد أولي، بسعر ${currency.toUpperCase()}. لا يمكن تكرار نفس توليفة القيم. تغيير العنوان وحده لا يغيّر قيم الخيارات.`
                : `Managed inventory, no initial stock, ${currency.toUpperCase()} price. Duplicate option combinations are blocked. Renaming a variant does not change its option values.`}
            </p>
            <form action={createVariant} className="m-action-form">
              <Fields locale={locale} product={product.id} />
              <input type="hidden" name="currency" value={currency} />
              <label>
                {ar ? "عنوان الخيار" : "Variant title"}
                <input name="title" dir="auto" required maxLength={100} />
              </label>
              <label>
                {ar ? "رمز المنتج" : "SKU"}
                <input
                  name="sku"
                  required
                  pattern="[a-zA-Z0-9ÇĞİÖŞÜçğıöşü_\-]+"
                  maxLength={100}
                  dir="ltr"
                />
              </label>
              {product.options.map((o) => (
                <label key={o.id}>
                  {o.title}
                  <select name={`option_${o.id}`} dir="auto" required>
                    {o.values.map((value) => (
                      <option key={value.id} value={value.value}>
                        {value.value}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <label>
                {ar
                  ? `السعر (${currency.toUpperCase()})`
                  : `Price (${currency.toUpperCase()})`}
                <input
                  name="price"
                  type="number"
                  min={0}
                  max={1000000}
                  step={currencyStep(currency)}
                  required
                  dir="ltr"
                />
              </label>
              <MerchantSubmit>
                {ar ? "إنشاء الخيار" : "Create variant"}
              </MerchantSubmit>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
