"use server";
import { merchantLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "./medusa-admin";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
export async function saveCustomer(form: FormData) {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const id = String(form.get("id"));
  if (!/^cus_[A-Za-z0-9]{1,100}$/.test(id)) redirect(`/${locale}/customers`);
  let ok = false;
  try {
    const operation = String(form.get("operation"));
    if (form.get("confirm") !== "yes") throw Error();
    const body: Record<string, unknown> = {
      operation,
      revision: form.get("revision"),
      confirm: true,
    };
    const fields =
      operation === "profile"
        ? ["first_name", "last_name", "company_name", "phone"]
        : operation === "address_delete"
          ? ["address_id", "confirm_address_id"]
          : [
              "address_name",
              "first_name",
              "last_name",
              "company",
              "address_1",
              "address_2",
              "city",
              "province",
              "postal_code",
              "country_code",
              "phone",
              ...(operation === "address_update" ? ["address_id"] : []),
            ];
    for (const field of fields) body[field] = String(form.get(field) || "");
    await admin(`/merchant-customers/${id}/edit`, body);
    ok = true;
  } catch {}
  revalidatePath(`/${locale}/customers`, "layout");
  redirect(`/${locale}/customers/${id}/edit?result=${ok ? "saved" : "error"}`);
}
