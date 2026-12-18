import { message } from "@bubbles/locale/merchant-messages";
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
type Locale = "ar" | "en" | "tr";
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
    return <p>{message(locale, "m0451")}</p>;
  return (
    <div className="m-variant-stock">
      <h3>{message(locale, "m0452")}</h3>
      <p className="m-help">{message(locale, "m0453")}</p>
      {locations === null ? (
        <p role="alert">{message(locale, "m0454")}</p>
      ) : !locations.length ? (
        <p>{message(locale, "m0455")}</p>
      ) : (
        <div
          className="m-table-scroll"
          role="region"
          tabIndex={0}
          aria-label={message(locale, "m0456")}
        >
          <table>
            <thead>
              <tr>
                {(
                  [
                    "column5",
                    "column6",
                    "column7",
                    "column8",
                    "column9",
                  ] as const
                )
                  .map((key) => message(locale, key))
                  .map((t) => (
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
                          {message(locale, "m0457")}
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
                          {message(locale, "m0458")}
                        </label>
                        <MerchantSubmit>
                          {message(locale, "m0459")}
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
        <h2>{message(locale, "m0460")}</h2>
        <p role="alert">
          {message(locale, "m0461")}{" "}
          <a href={`/${locale}/commerce`}>{message(locale, "m0324")}</a>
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
      <h2>{message(locale, "m0462")}</h2>
      <p>{message(locale, "m0463")}</p>
      <p className="m-help">{message(locale, "m0464")}</p>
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
                    {message(locale, "m0465")}
                    <input
                      name="title"
                      dir="auto"
                      defaultValue={v.title}
                      required
                      maxLength={100}
                    />
                  </label>
                  <label>
                    {message(locale, "m0334")}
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
                          {message(locale, "m0466")} ·{" "}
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
                        {message(locale, "dynamic5", {
                          v0: currency.toUpperCase(),
                        })}
                      </label>
                      <label>
                        {message(locale, "dynamic6", {
                          v0: currency.toUpperCase(),
                        })}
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
                          {message(locale, "m0467")}
                        </small>
                      </label>
                    </>
                  ) : (
                    <p className="m-full">{message(locale, "m0468")}</p>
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
                          {message(locale, "m0469")}
                        </label>
                        <label>
                          {message(locale, "m0470")}
                          <select name="new_currency" defaultValue="">
                            {" "}
                            <option value="" disabled>
                              {message(locale, "m0081")}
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
                          {message(locale, "m0471")}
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
                    {message(locale, "m0472")}
                  </label>
                </div>
                <MerchantSubmit>{message(locale, "m0473")}</MerchantSubmit>
              </form>
              <Stock
                variant={v}
                product={product.id}
                locale={locale}
                locations={locations}
              />
              {product.status === "draft" && product.variants.length > 1 && (
                <details className="m-variant-remove">
                  <summary>{message(locale, "m0474")}</summary>
                  <p>
                    {message(locale, "m0475")} <bdi>{v.sku || v.id}</bdi>
                  </p>
                  <form action={removeVariant}>
                    <Fields
                      locale={locale}
                      product={product.id}
                      variant={v.id}
                    />
                    <label>
                      {message(locale, "m0476")}
                      <input
                        name="confirm_sku"
                        required
                        maxLength={100}
                        dir="ltr"
                      />
                    </label>
                    <MerchantSubmit className="m-button m-danger-button">
                      {message(locale, "m0477")}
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
            <h3>{message(locale, "m0478")}</h3>
            <p className="m-help">{message(locale, "m0479")}</p>
            <form action={addOptionValue} className="m-action-form">
              <Fields locale={locale} product={product.id} />
              <input type="hidden" name="currency" value={currency} />
              <label>
                {message(locale, "m0480")}
                <select name="option" required>
                  {product.options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {message(locale, "m0481")}
                <input name="value" dir="auto" required maxLength={100} />
              </label>
              <MerchantSubmit>{message(locale, "m0482")}</MerchantSubmit>
            </form>
          </section>
          <section>
            <h3>{message(locale, "m0483")}</h3>
            <p className="m-help">
              {message(locale, "dynamic7", { v0: currency.toUpperCase() })}
            </p>
            <form action={createVariant} className="m-action-form">
              <Fields locale={locale} product={product.id} />
              <input type="hidden" name="currency" value={currency} />
              <label>
                {message(locale, "m0465")}
                <input name="title" dir="auto" required maxLength={100} />
              </label>
              <label>
                {message(locale, "m0334")}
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
                {message(locale, "dynamic8", { v0: currency.toUpperCase() })}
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
              <MerchantSubmit>{message(locale, "m0484")}</MerchantSubmit>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
