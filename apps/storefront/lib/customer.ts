import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { checkoutCountries } from "./checkout";
import { region } from "./commerce";
import { CommerceError, store } from "./commerce";
export type Customer = {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
};
export type CustomerAddress = {
  id: string;
  address_name?: string;
  first_name: string;
  last_name: string;
  address_1: string;
  address_2?: string;
  city: string;
  postal_code: string;
  country_code: string;
  phone?: string;
};
export type CustomerOrder = {
  id: string;
  display_id: number;
  created_at: string;
  currency_code: string;
  total: number;
  status: string;
  payment_status: string;
  fulfillment_status: string;
};
export const customerToken = async () =>
  (await cookies()).get("bubbles-customer")?.value;
export const currentCustomer = cache(async () => {
  const token = await customerToken();
  if (!token) return null;
  try {
    return (
      await store<{ customer: Customer }>(
        "/customers/me",
        undefined,
        "GET",
        token,
      )
    ).customer;
  } catch (error) {
    if (
      error instanceof CommerceError &&
      [401, 403, 404].includes(error.status)
    )
      return null;
    throw error;
  }
});
export async function customerAddresses(token: string) {
  const addresses: CustomerAddress[] = [];
  let count = 0;
  do {
    const result = await store<{ addresses: CustomerAddress[]; count: number }>(
      `/customers/me/addresses?limit=50&offset=${addresses.length}`,
      undefined,
      "GET",
      token,
    );
    addresses.push(...result.addresses);
    count = result.count;
    if (!result.addresses.length) break;
  } while (addresses.length < count);
  return addresses;
}
export async function customerOrders(token: string, page = 1) {
  return store<{ orders: CustomerOrder[]; count: number }>(
    `/orders?limit=10&offset=${(page - 1) * 10}&order=-created_at&fields=+total`,
    undefined,
    "GET",
    token,
  );
}
export async function authenticate(
  operation: "login" | "register",
  email: string,
  password: string,
) {
  const res = await fetch(
    `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}/auth/customer/emailpass${operation === "register" ? "/register" : ""}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    },
  );
  if (!res.ok) throw new Error("Authentication failed");
  const data = (await res.json()) as { token?: string };
  if (!data.token) throw new Error("Additional authentication required");
  return data.token;
}
export async function setCustomerSession(token: string) {
  (await cookies()).set("bubbles-customer", token, {
    httpOnly: true,
    sameSite: "lax",
    secure:
      process.env.STOREFRONT_SECURE_COOKIES === "true" ||
      (await headers()).get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
}

export async function customerAddressCountries() {
  const market = await region();
  const countries = await checkoutCountries({ region_id: market.id });
  if (
    !countries.length ||
    countries.some((c) => !c || !/^[a-z]{2}$/.test(c.iso_2))
  )
    throw Error("Address countries unavailable");
  return countries;
}
