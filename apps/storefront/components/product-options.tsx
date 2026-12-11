"use client";
import { useState } from "react";
import type { Product } from "../lib/commerce";
import { available, preferredVariant } from "../lib/catalog-view";
import { cartAction } from "../lib/actions";
import { Submit } from "./furni-interactions";
export function ProductOptions({
  product,
  locale,
}: {
  product: Product;
  locale: "ar" | "en";
}) {
  const ar = locale === "ar";
  const [id, setId] = useState(preferredVariant(product)?.id || "");
  const [quantity, setQuantity] = useState(1);
  const variant = product.variants.find((v) => v.id === id);
  const ready = !!variant && available(variant);
  const max =
    variant?.manage_inventory === false || variant?.allow_backorder
      ? 100
      : Math.min(100, variant?.inventory_quantity || 0);
  const price = variant?.calculated_price;
  return (
    <form action={cartAction} className="f-product-options">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="operation" value="add" />
      <fieldset>
        <legend>{ar ? "الحجم" : "Size"}</legend>
        <div className="f-size-options">
          {[...product.variants]
            .sort((a, b) => a.title.localeCompare(b.title))
            .map((v) => (
              <label key={v.id} data-selected={v.id === id}>
                <input
                  type="radio"
                  name="variant"
                  value={v.id}
                  checked={v.id === id}
                  onChange={() => {
                    setId(v.id);
                    setQuantity(1);
                  }}
                />
                <bdi dir="ltr">{v.title}</bdi>
                {!available(v) && (
                  <small> · {ar ? "غير متاح" : "Unavailable"}</small>
                )}
              </label>
            ))}
        </div>
      </fieldset>
      <div aria-live="polite" className="f-selection-summary">
        <strong>
          {price
            ? new Intl.NumberFormat(locale, {
                style: "currency",
                currency: price.currency_code.toUpperCase(),
              }).format(price.calculated_amount)
            : ar
              ? "السعر غير متاح"
              : "Price unavailable"}
        </strong>
        <p>
          {ready
            ? variant?.allow_backorder
              ? ar
                ? "متاح للطلب المسبق"
                : "Available on backorder"
              : ar
                ? "متوفر"
                : "In stock"
            : ar
              ? "هذا الخيار غير متاح للشراء حاليًا."
              : "This option is not currently available to purchase."}
        </p>
        {variant?.sku && (
          <p>
            {ar ? "رمز المنتج" : "SKU"}: <bdi>{variant.sku}</bdi>
          </p>
        )}
      </div>
      <div className="f-purchase-row">
        <label>
          {ar ? "الكمية" : "Quantity"}
          <input
            name="quantity"
            type="number"
            min={1}
            max={Math.max(1, max)}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            required
            disabled={!ready}
          />
        </label>
        <Submit
          className="f-btn"
          disabled={
            !ready ||
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            quantity > max
          }
        >
          {ar ? "أضف إلى السلّة" : "Add to cart"}
        </Submit>
      </div>
      <p className="f-tax-note">
        {ar
          ? "تُحسب الضرائب والشحن في السلّة وفق العنوان."
          : "Tax and shipping are calculated in the cart based on your address."}
      </p>
    </form>
  );
}
