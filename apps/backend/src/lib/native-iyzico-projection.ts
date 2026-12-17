import { BigNumber } from "@medusajs/framework/utils";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import {
  iyzicoMinorUnits,
  type IyzicoAddress,
  type IyzicoCheckoutInput,
} from "../integrations/iyzico/client";
/** Native graph result, not a request body. Caller must establish cart ownership,
 * hold the cart write lane, and recheck delivery/price revisions before use. */
export type IyzicoNativeCart = {
  id: string;
  completed_at?: string | Date | null;
  currency_code: string;
  total: number | string | BigNumber;
  shipping_total: number | string | BigNumber;
  email?: string | null;
  customer_id?: string | null;
  shipping_address?: NativeAddress | null;
  billing_address?: NativeAddress | null;
  region?: { countries?: { iso_2: string; display_name: string }[] };
  items: {
    id: string;
    title: string;
    quantity: number;
    total: number | string | BigNumber;
    requires_shipping: boolean;
  }[];
};
type NativeAddress = {
  first_name?: string | null;
  last_name?: string | null;
  address_1?: string | null;
  address_2?: string | null;
  city?: string | null;
  country_code?: string | null;
  postal_code?: string | null;
  phone?: string | null;
};
function text(value: unknown, max = 256) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > max ||
    /[\x00-\x1f\x7f]/.test(value)
  )
    throw Error("Incomplete native iyzico checkout details");
  return value.trim();
}
// PostgreSQL numeric fields can carry scale padding. Remove only insignificant
// trailing fractional zeroes; never round or coerce arbitrary objects.
function nativeDecimal(value: unknown) {
  const source = value instanceof BigNumber ? value.toString() : value;
  return typeof source === "string"
    ? source.replace(/(\.[0-9]*?)0+$/, "$1").replace(/\.$/, "")
    : source;
}
function nativeMinor(value: unknown) {
  return iyzicoMinorUnits(nativeDecimal(value));
}
function nonnegativeMinor(value: unknown) {
  const normalized = nativeDecimal(value);
  return normalized === 0 || normalized === "0"
    ? 0n
    : iyzicoMinorUnits(normalized);
}
function decimal(minor: bigint) {
  return `${minor / 100n}.${String(minor % 100n).padStart(2, "0")}`;
}
function address(
  raw: NativeAddress | undefined | null,
  countries: NonNullable<IyzicoNativeCart["region"]>["countries"],
): IyzicoAddress {
  if (!raw) throw Error("Native iyzico address required");
  const country = countries?.find(
    (country) => country.iso_2 === raw.country_code,
  )?.display_name;
  return {
    contactName: `${text(raw.first_name)} ${text(raw.last_name)}`,
    city: text(raw.city),
    country: text(country),
    address: [text(raw.address_1), raw.address_2 ? text(raw.address_2) : ""]
      .filter(Boolean)
      .join(", "),
    ...(raw.postal_code ? { zipCode: text(raw.postal_code, 32) } : {}),
  };
}
export function nativeIyzicoProjection(
  cart: IyzicoNativeCart,
  session: {
    id: string;
    provider_id: string;
    amount: number | string | BigNumber;
    currency_code: string;
  },
  shopper: {
    identityNumber: string;
    trustedIp: string;
    billingSameAsShipping: boolean;
  },
  bindingSecret: string,
) {
  if (
    bindingSecret.length < 32 ||
    !/^cart_[A-Za-z0-9]+$/.test(cart.id) ||
    cart.completed_at ||
    !/^payses_[A-Za-z0-9]+$/.test(session.id) ||
    session.provider_id !== "pp_iyzico_iyzico" ||
    session.currency_code !== cart.currency_code ||
    !["try", "usd", "eur", "gbp"].includes(cart.currency_code) ||
    nativeMinor(session.amount) !== nativeMinor(cart.total) ||
    !Array.isArray(cart.items) ||
    !cart.items.length ||
    cart.items.length > 99 ||
    new Set(cart.items.map((item) => item.id)).size !== cart.items.length
  )
    throw Error("Native iyzico cart/session mismatch");
  if (
    !/^[0-9]{5,20}$/.test(shopper.identityNumber) ||
    !isIP(shopper.trustedIp) ||
    typeof shopper.billingSameAsShipping !== "boolean"
  )
    throw Error("iyzico buyer identity and trusted IP required");
  const shipping = address(cart.shipping_address, cart.region?.countries);
  const billing = shopper.billingSameAsShipping
    ? shipping
    : address(cart.billing_address, cart.region?.countries);
  const buyerAddress = shopper.billingSameAsShipping
    ? cart.shipping_address
    : cart.billing_address;
  const items: IyzicoCheckoutInput["items"] = cart.items.map((item) => {
    if (
      !/^cali_[A-Za-z0-9]+$/.test(item.id) ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity < 1 ||
      typeof item.requires_shipping !== "boolean"
    )
      throw Error("Native iyzico item is invalid");
    return {
      id: item.id,
      name: text(item.title),
      category1: "Store merchandise",
      itemType: item.requires_shipping ? "PHYSICAL" : "VIRTUAL",
      price: decimal(nativeMinor(item.total)),
    };
  });
  const shippingMinor = nonnegativeMinor(cart.shipping_total);
  if (shippingMinor > 0n)
    items.push({
      id: `shipping_${cart.id}`,
      name: "Delivery",
      category1: "Delivery",
      itemType: "VIRTUAL",
      price: decimal(shippingMinor),
    });
  if (
    items.reduce((sum, item) => sum + iyzicoMinorUnits(item.price), 0n) !==
    nativeMinor(cart.total)
  )
    throw Error("Native iyzico item/shipping totals do not match cart");
  const email = text(cart.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw Error("Native iyzico email required");
  const projection: IyzicoCheckoutInput = {
    reference: session.id,
    basketId: cart.id,
    amount: decimal(nativeMinor(cart.total)),
    currency: cart.currency_code.toUpperCase(),
    items,
    shippingAddress: shipping,
    billingAddress: billing,
    buyer: {
      id: cart.customer_id || cart.id,
      name: text(buyerAddress?.first_name),
      surname: text(buyerAddress?.last_name),
      email,
      identityNumber: shopper.identityNumber,
      registrationAddress: billing.address,
      city: billing.city,
      country: billing.country,
      ip: shopper.trustedIp,
      ...(buyerAddress?.phone
        ? { gsmNumber: text(buyerAddress.phone, 32) }
        : {}),
      ...(buyerAddress?.postal_code
        ? { zipCode: text(buyerAddress.postal_code, 32) }
        : {}),
    },
  };
  return {
    iyzico_checkout: projection,
    iyzico_projection_signature: createHmac("sha256", bindingSecret)
      .update("iyzico-cart-projection-v1\n" + JSON.stringify(projection))
      .digest("hex"),
  };
}
