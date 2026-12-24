"use server";
import { libraryFormValues } from "./library-form-state";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant, AdminError } from "./medusa-admin";
import { revalidatePath } from "next/cache";
export type LibraryState = {
  values: Record<string, string>;
  attempt?: number;
  notice?: "saved" | "error" | "invalid" | "conflict" | "unconfirmed";
};
export async function saveLibrary(
  _previous: LibraryState,
  form: FormData,
): Promise<LibraryState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const { values, invalid } = libraryFormValues(form);
  const attempt = Number.isSafeInteger(_previous.attempt)
    ? Math.min(Math.max(_previous.attempt!, 0) + 1, 1000000)
    : 1;
  if (invalid) return { values, attempt, notice: "invalid" };
  let dispatched = false;
  try {
    const body: Record<string, string> = { ...values };
    if (values.operation === "upload") {
      const file = form.get("image");
      if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024)
        throw new Error("Image exceeds limit");
      body.content = Buffer.from(await file.arrayBuffer()).toString("base64");
    }
    dispatched = true;
    const result = await admin<{ revision: string }>("/media-library", body);
    revalidatePath(`/${locale}/media`);
    return {
      values: { ...values, _revision: result.revision },
      attempt,
      notice: "saved",
    };
  } catch (error) {
    return {
      values,
      attempt,
      notice:
        error instanceof AdminError && error.status === 409
          ? "conflict"
          : error instanceof AdminError && [400, 422].includes(error.status)
            ? "invalid"
            : dispatched &&
                !(
                  error instanceof AdminError &&
                  [401, 403, 404].includes(error.status)
                )
              ? "unconfirmed"
              : "error",
    };
  }
}
