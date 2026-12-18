"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant } from "./medusa-admin";
import { revalidatePath } from "next/cache";
export type BrandState = {
  values: Record<string, string>;
  notice?: "saved" | "error";
};
export async function saveBrand(
  _previous: BrandState,
  form: FormData,
): Promise<BrandState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const values = Object.fromEntries(
    [...form.entries()].filter(
      ([k, v]) => k !== "locale" && !k.startsWith("$") && typeof v === "string",
    ),
  ) as Record<string, string>;
  try {
    const result = await admin<{ revision: string }>("/brand-settings", values);
    values._revision = result.revision;
    revalidatePath(`/${locale}/settings`);
    return { values, notice: "saved" };
  } catch {
    return { values, notice: "error" };
  }
}
