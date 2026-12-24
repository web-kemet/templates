"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant } from "./medusa-admin";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
export async function saveCommerce(form: FormData) {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const body: Record<string, unknown> = Object.fromEntries(
    [...form.entries()].filter(
      ([k, v]) => typeof v === "string" && !k.startsWith("$") && k !== "locale",
    ),
  );
  for (const key of [
    "confirm",
    "tax_confirm",
    "automatic_taxes",
    "is_tax_inclusive",
  ])
    body[key] = form.get(key) === "on";
  if (form.has("rate")) {
    const value = form.get("rate");
    body.rate =
      typeof value === "string" && value.trim() ? Number(value) : null;
  }
  let notice = "error";
  try {
    await admin("/commerce-settings", body);
    notice = "saved";
  } catch {}
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/commerce?notice=${notice}`);
}
