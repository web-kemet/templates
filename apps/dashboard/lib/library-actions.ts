"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant } from "./medusa-admin";
import { revalidatePath } from "next/cache";
export type LibraryState = {
  values: Record<string, string>;
  notice?: "saved" | "error";
};
export async function saveLibrary(
  _previous: LibraryState,
  form: FormData,
): Promise<LibraryState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const values = Object.fromEntries(
    [...form.entries()].filter(
      ([k, v]) => typeof v === "string" && !k.startsWith("$") && k !== "locale",
    ),
  ) as Record<string, string>;
  try {
    const body: Record<string, string> = { ...values };
    if (values.operation === "upload") {
      const file = form.get("image");
      if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024)
        throw new Error("Image exceeds limit");
      body.content = Buffer.from(await file.arrayBuffer()).toString("base64");
    }
    const result = await admin<{ revision: string }>("/media-library", body);
    revalidatePath(`/${locale}/media`);
    return {
      values: { ...values, _revision: result.revision },
      notice: "saved",
    };
  } catch {
    return { values, notice: "error" };
  }
}
