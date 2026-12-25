"use server";
import { merchantLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant, AdminError } from "./medusa-admin";
import {
  customerFormValues,
  type CustomerSaveState,
} from "./customer-form-state";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
export async function saveCustomer(
  previous: CustomerSaveState,
  form: FormData,
): Promise<CustomerSaveState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const { values, fields } = customerFormValues(form);
  const attempt = Number.isSafeInteger(previous.attempt)
    ? Math.min(Math.max(previous.attempt, 0) + 1, 1000000)
    : 1;
  if (fields.length) return { values, fields, attempt, notice: "invalid" };
  const { id, ...body } = values;
  try {
    await admin(`/merchant-customers/${id}/edit`, { ...body, confirm: true });
  } catch (error) {
    return {
      values,
      fields: [],
      attempt,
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
  revalidatePath(`/${locale}/customers`, "layout");
  redirect(`/${locale}/customers/${id}/edit?result=saved`);
}
