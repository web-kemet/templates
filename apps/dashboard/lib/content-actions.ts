"use server";
import { contentFormValues } from "./content-form-state";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant, AdminError } from "./medusa-admin";
import { revalidatePath } from "next/cache";
export type ContentState = {
  values: Record<string, string>;
  notice?:
    | "saved"
    | "published"
    | "error"
    | "invalid"
    | "conflict"
    | "unconfirmed";
};
export async function saveContent(
  _previous: ContentState,
  form: FormData,
): Promise<ContentState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const { values, invalid } = contentFormValues(form);
  if (invalid) return { values, notice: "invalid" };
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
  } catch (error) {
    return {
      values,
      notice:
        error instanceof AdminError && error.status === 409
          ? "conflict"
          : error instanceof AdminError && [400, 422].includes(error.status)
            ? "invalid"
            : error instanceof AdminError &&
                [401, 403, 404].includes(error.status)
              ? "error"
              : "unconfirmed",
    };
  }
}
