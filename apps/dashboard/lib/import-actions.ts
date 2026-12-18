"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant } from "./medusa-admin";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
export async function uploadProducts(form: FormData) {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  let id = "";
  try {
    const file = form.get("file");
    if (!(file instanceof File) || file.size < 1 || file.size > 256 * 1024)
      throw Error("File");
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext !== "csv" && ext !== "xlsx") throw Error("Format");
    const result = await admin<{ job: { id: string } }>("/product-imports", {
      format: ext,
      content: Buffer.from(await file.arrayBuffer()).toString("base64"),
    });
    id = result.job.id;
  } catch {}
  redirect(
    id
      ? `/${locale}/products/import?id=${id}`
      : `/${locale}/products/import?error=upload`,
  );
}
export async function importCommand(form: FormData) {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const id = String(form.get("id") || "");
  if (!/^imp_[a-f0-9]{32}$/.test(id))
    redirect(`/${locale}/products/import?error=command`);
  let failed = false;
  try {
    const operation = String(form.get("operation"));
    if (!["confirm", "cancel"].includes(operation)) throw Error("Command");
    await admin(
      `/product-imports/${id}`,
      operation === "cancel"
        ? { operation }
        : {
            operation,
            preview_hash: String(form.get("preview_hash") || ""),
            confirm: form.get("confirm") === "on",
          },
    );
  } catch {
    failed = true;
  }
  revalidatePath(`/${locale}/products`);
  redirect(
    `/${locale}/products/import?id=${id}${failed ? "&error=command" : ""}`,
  );
}
