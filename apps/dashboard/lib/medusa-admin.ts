import "server-only";
import { traceMerchantAuth } from "./merchant-auth-trace";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
export type Merchant = {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
};
export type AdminProduct = {
  updated_at?: string;
  id: string;
  title: string;
  handle: string;
  description?: string;
  status: string;
  metadata?: Record<string, unknown>;
  thumbnail?: string | null;
  images: { id: string; url: string }[];
  options: {
    id: string;
    title: string;
    values: { id: string; value: string }[];
  }[];
  variants: AdminVariant[];
};
export type InventoryLevel = {
  location_id: string;
  stocked_quantity: number;
  reserved_quantity: number;
  available_quantity: number;
  updated_at: string;
};
export type AdminVariant = {
  id: string;
  title: string;
  sku?: string;
  manage_inventory: boolean;
  allow_backorder: boolean;
  options?: { option_id: string; value: string }[];
  inventory_items?: {
    inventory_item_id: string;
    required_quantity: number;
    inventory?: { location_levels: InventoryLevel[] };
  }[];
  prices?: {
    id: string;
    amount: number;
    currency_code: string;
    min_quantity?: number | null;
    max_quantity?: number | null;
    rules?: Record<string, string>;
  }[];
};
export type StockLocation = { id: string; name: string };
export async function stockLocations() {
  const locations: StockLocation[] = [];
  let count = 0;
  do {
    const result = await admin<{
      stock_locations: StockLocation[];
      count: number;
    }>(`/stock-locations?limit=100&offset=${locations.length}`);
    locations.push(...result.stock_locations);
    count = result.count;
    if (!result.stock_locations.length) break;
  } while (locations.length < count);
  return locations;
}

export class AdminError extends Error {
  constructor(public status: number) {
    super(`Admin request failed (${status})`);
  }
}
export async function admin<T>(
  path: string,
  body?: unknown,
  method?: string,
  explicitToken?: string,
): Promise<T> {
  const token =
    explicitToken || (await cookies()).get("bubbles-merchant")?.value;
  if (!token) throw new AdminError(401);
  const response = await fetch(
    `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}/admin${path}`,
    {
      method: method || (body === undefined ? "GET" : "POST"),
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!response.ok) throw new AdminError(response.status);
  return response.json() as Promise<T>;
}
export const currentMerchant = cache(async () => {
  try {
    const user = (await admin<{ user: Merchant }>("/users/me")).user;
    await traceMerchantAuth("authenticated");
    return user;
  } catch (error) {
    if (error instanceof AdminError && error.status === 401) {
      await traceMerchantAuth(
        (await cookies()).has("bubbles-merchant")
          ? "backend-unauthorized"
          : "cookie-missing",
      );
      return null;
    }
    throw error;
  }
});
export async function requireMerchant(locale: string) {
  const user = await currentMerchant();
  if (!user) redirect(`/${locale}/login?reason=session`);
  return user;
}
export function validProductId(id: string) {
  return /^prod_[a-zA-Z0-9]+$/.test(id);
}
export async function getProduct(id: string) {
  if (!validProductId(id)) throw new AdminError(404);
  return (
    await admin<{ product: AdminProduct }>(
      `/products/${id}?fields=+metadata,*variants.prices,*variants.inventory_items,*variants.inventory_items.inventory.location_levels`,
    )
  ).product;
}

export async function defaultCurrency(form?: FormData) {
  const settings = await admin<{ effective: { currency_code: string } | null }>(
    "/commerce-settings",
  );
  const currency = settings.effective?.currency_code;
  if (!currency) throw new Error("Configure a default market first");
  if (form?.has("currency") && form.get("currency") !== currency)
    throw new Error("Market changed. Reload first.");
  return currency;
}

export async function priceCurrencies() {
  const settings = await admin<{
    supported_currencies: { currency_code: string }[];
    regions: { currency_code: string }[];
  }>("/commerce-settings");
  return [
    ...new Set([
      ...settings.supported_currencies.map((c) => c.currency_code),
      ...settings.regions.map((r) => r.currency_code),
    ]),
  ].sort();
}
