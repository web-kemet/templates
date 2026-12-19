import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { cartCookieName } from "./cart-cookie-name";
export type Variant = {
  id: string;
  title: string;
  sku?: string;
  manage_inventory?: boolean;
  allow_backorder?: boolean;
  inventory_quantity?: number;
  calculated_price?: { calculated_amount: number; currency_code: string };
};
export type Product = {
  thumbnail?: string;
  images?: { id: string; url: string }[];
  id: string;
  title: string;
  handle: string;
  description?: string;
  metadata?: Record<string, string>;
  variants: Variant[];
  collection?: {
    id: string;
    handle: string;
    title: string;
    metadata?: Record<string, string>;
  };
};
export type Cart = {
  customer_id?: string | null;
  id: string;
  region_id: string;
  metadata?: Record<string, unknown>;
  currency_code: string;
  promotions?: { id: string; code?: string; is_automatic?: boolean }[];
  email?: string;
  items: {
    id: string;
    title: string;
    product_title?: string;
    thumbnail?: string;
    quantity: number;
    unit_price: number;
    total: number;
    variant_id: string;
    product_id: string;
    variant_title?: string;
  }[];
  subtotal: number;
  item_subtotal: number;
  shipping_subtotal: number;
  discount_subtotal: number;
  total: number;
  tax_total: number;
  shipping_total: number;
  discount_total: number;
  shipping_address?: Record<string, string>;
  shipping_methods?: { shipping_option_id: string; amount: number }[];
  completed_at?: string;
};
export class CommerceError extends Error {
  constructor(public status: number) {
    super(`Commerce request failed (${status})`);
  }
}
export async function store<T>(
  path: string,
  body?: unknown,
  method?: string,
  token?: string,
  checkoutBridge?: string,
  checkoutOwner?: string,
): Promise<T> {
  if (
    process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true" &&
    (method || (body === undefined ? "GET" : "POST")) !== "GET"
  ) {
    const jar = await cookies();
    checkoutBridge ??= process.env.PAYMENT_CHECKOUT_BRIDGE_SECRET;
    checkoutOwner ??= jar.get(
      process.env.STOREFRONT_EMBEDDED_PREVIEW === "true"
        ? "bubbles-checkout-owner-preview"
        : "bubbles-checkout-owner",
    )?.value;
    token ??= jar.get("bubbles-customer")?.value;
  }
  const key = process.env.MEDUSA_PUBLISHABLE_KEY;
  if (!key) throw new Error("Store connection is not configured");
  const response = await fetch(
    `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}/store${path}`,
    {
      method: method || (body === undefined ? "GET" : "POST"),
      headers: {
        "content-type": "application/json",
        "x-publishable-api-key": key,
        ...(checkoutBridge ? { "x-checkout-bridge": checkoutBridge } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(checkoutOwner ? { "x-checkout-owner": checkoutOwner } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    },
  );
  if (!response.ok) throw new CommerceError(response.status);
  return response.json() as Promise<T>;
}
export const region = cache(async function region() {
  const settings = await store<{ region_id: string; currency_code: string }>(
    "/commerce-settings",
  );
  const { region } = await store<{
    region: { id: string; currency_code: string };
  }>(`/regions/${settings.region_id}`);
  if (region.currency_code !== settings.currency_code)
    throw new Error("Default market currency mismatch");
  return region;
});
export const catalog = cache(async function catalog() {
  const r = await region();
  const products: Product[] = [];
  let count = 0;
  do {
    const result = await store<{ products: Product[]; count: number }>(
      `/products?limit=100&offset=${products.length}&region_id=${r.id}&fields=*variants.calculated_price,+metadata,*collection,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder`,
    );
    products.push(...result.products);
    count = result.count;
    if (!result.products.length) break;
  } while (products.length < count);
  return products;
});
export async function currentCart(): Promise<Cart | null> {
  const id = await currentCartId();
  if (!id) return null;
  try {
    const cart = (
      await store<{ cart: Cart }>(
        `/carts/${id}?fields=+items.total,+items.subtotal,+items.tax_total,+items.discount_total,+item_subtotal,+shipping_subtotal,+discount_subtotal`,
      )
    ).cart;
    return cart.completed_at ? null : cart;
  } catch (error) {
    if (error instanceof CommerceError && error.status === 404) return null;
    throw error;
  }
}
export { money } from "./money";

export function mediaUrl(url?: string) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.pathname.startsWith("/static/"))
      return `/media/${encodeURIComponent(parsed.pathname.split("/").pop()!)}`;
    if (parsed.protocol === "https:") return url;
  } catch {}
  return null;
}

/** Also usable after completion; currentCart deliberately hides completed carts. */
export async function currentCartId() {
  const id = (await cookies()).get(
    cartCookieName(process.env.STOREFRONT_EMBEDDED_PREVIEW === "true"),
  )?.value;
  return id && /^cart_[a-zA-Z0-9]+$/.test(id) ? id : null;
}
