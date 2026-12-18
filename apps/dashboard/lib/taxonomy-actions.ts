"use server";
import { merchantLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "./medusa-admin";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
export async function saveTaxonomy(form: FormData) {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const kind = String(form.get("kind")),
    operation = String(form.get("operation")),
    id = String(form.get("id") || "");
  let ok = false;
  try {
    if (
      !["collection", "category", "product"].includes(kind) ||
      !["create", "update", "delete", "assign"].includes(operation) ||
      form.get("confirm") !== "yes"
    )
      throw Error();
    const body: Record<string, unknown> = {
      kind,
      operation,
      confirm: true,
      revision: form.get("revision"),
    };
    if (operation !== "create") body.id = id;
    if (operation === "assign") {
      body.collection_id = String(form.get("collection_id") || "") || null;
      body.category_ids = form.getAll("category_ids");
    } else if (operation === "delete")
      body.confirm_handle = form.get("confirm_handle");
    else {
      body.name = form.get("name");
      body.handle = form.get("handle");
      if (kind === "category") {
        body.description = form.get("description") || "";
        body.parent_category_id =
          String(form.get("parent_category_id") || "") || null;
        const rank = String(form.get("rank") || "");
        if (!/^\d{1,5}$/.test(rank)) throw Error();
        body.rank = Number(rank);
        body.is_active = form.get("is_active") === "on";
        body.is_internal = form.get("is_internal") === "on";
      }
    }
    await admin("/merchant-taxonomy", body);
    ok = true;
  } catch {}
  revalidatePath(`/${locale}`, "layout");
  const target =
    kind === "product" && /^prod_[A-Za-z0-9]+$/.test(id)
      ? `/${locale}/products/${id}`
      : `/${locale}/taxonomy`;
  redirect(
    `${target}?${kind === "product" ? "" : `kind=${kind === "category" ? "category" : "collection"}&`}taxonomy=${ok ? "saved" : "error"}`,
  );
}
