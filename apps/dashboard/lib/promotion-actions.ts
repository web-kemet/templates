"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { admin, requireMerchant } from "./medusa-admin";
import { offerInput, simpleOffer, type Offer } from "./promotion-validation";
export async function saveOffer(form: FormData) {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  let failed = false;
  try {
    const operation = String(form.get("operation"));
    if (form.get("confirm") !== "yes") throw new Error("Confirmation required");
    if (operation === "create") {
      const input = offerInput(form);
      await admin("/promotions", {
        code: input.code,
        is_automatic: input.is_automatic,
        type: "standard",
        status: "draft",
        application_method: {
          type: "percentage",
          target_type: "order",
          allocation: "across",
          value: input.value,
        },
      });
    } else {
      const id = String(form.get("id") || "");
      if (!/^promo_[a-zA-Z0-9]+$/.test(id)) throw new Error("Invalid ID");
      const { promotion } = await admin<{ promotion: Offer }>(
        `/promotions/${id}`,
      );
      if (
        !simpleOffer(promotion) ||
        promotion.updated_at !== form.get("expected")
      )
        throw new Error("Unsupported or stale offer");
      if (operation === "edit") {
        if (promotion.status === "active") throw new Error("Deactivate first");
        const input = offerInput(form);
        if (input.is_automatic !== promotion.is_automatic)
          throw new Error("Mode cannot change");
        await admin(`/promotions/${id}`, {
          code: input.code,
          application_method: { value: input.value },
        });
      } else if (operation === "status") {
        const status = String(form.get("status"));
        if (
          !["active", "inactive"].includes(status) ||
          String(form.get("confirm_code")) !== promotion.code
        )
          throw new Error("Invalid confirmation");
        await admin(`/promotions/${id}`, { status });
      } else throw new Error("Invalid operation");
    }
  } catch {
    failed = true;
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/discounts?${failed ? "error=offer" : "saved=offer"}`);
}
