"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant } from "./medusa-admin";
import { revalidatePath } from "next/cache";
export type ContentState = {
  values: Record<string, string>;
  notice?: "saved" | "published" | "error";
};
export async function saveContent(
  _previous: ContentState,
  form: FormData,
): Promise<ContentState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const values = Object.fromEntries(
    [...form.entries()].filter(
      ([k, v]) => k !== "locale" && !k.startsWith("$") && typeof v === "string",
    ),
  ) as Record<string, string>;
  try {
    const result = await admin<{
      draft: Record<string, string>;
      revision: string;
    }>("/storefront-content", values);
    revalidatePath(`/${locale}/content`);
    return {
      values: { ...result.draft, _revision: result.revision },
      notice: values._operation === "publish" ? "published" : "saved",
    };
  } catch {
    return { values, notice: "error" };
  }
}
