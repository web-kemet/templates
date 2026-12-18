"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant } from "./medusa-admin";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
export async function saveShipping(form: FormData) {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const body: Record<string, unknown> = Object.fromEntries(
    [...form.entries()].filter(
      ([k, v]) =>
        typeof v === "string" &&
        !k.startsWith("$") &&
        k !== "locale" &&
        !k.startsWith("price_"),
    ),
  );
  body.confirm = form.get("confirm") === "on";
  body.enabled = form.get("enabled") === "on";
  body.prices = [...form.entries()]
    .filter(([k, v]) => k.startsWith("price_") && String(v).trim() !== "")
    .map(([k, v]) => ({ currency_code: k.slice(6), amount: Number(v) }));
  let notice = "error";
  try {
    await admin("/shipping-setup", body);
    notice = "saved";
  } catch {}
  revalidatePath(`/${locale}/shipping`);
  revalidatePath(`/${locale}/products`, "layout");
  redirect(`/${locale}/shipping?notice=${notice}`);
}
