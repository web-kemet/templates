"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { randomUUID } from "node:crypto";
import { offerSchedule, simpleSchedule } from "./promotion-validation";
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
      const schedule = offerSchedule(form);
      await admin("/promotions", {
        code: input.code,
        is_automatic: input.is_automatic,
        type: "standard",
        status: "draft",
        ...(schedule.starts_at || schedule.ends_at
          ? {
              campaign: {
                name: `Offer window: ${input.code}`,
                campaign_identifier:
                  "offer-window-" + randomUUID().replaceAll("-", ""),
                ...schedule,
              },
            }
          : {}),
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
        const schedule = offerSchedule(form);
        if (promotion.campaign) {
          if (
            !simpleSchedule(promotion.campaign) ||
            promotion.campaign.updated_at !== form.get("campaign_expected")
          )
            throw Error("Stale schedule");
          const linked = await admin<{ count: number }>(
            `/promotions?campaign_id=${encodeURIComponent(promotion.campaign.id)}&limit=1`,
          );
          if (linked.count !== 1) throw Error("Shared campaign is read-only");
          await admin(`/campaigns/${promotion.campaign.id}`, schedule);
        } else if (schedule.starts_at || schedule.ends_at) {
          // Inactive offers only: failure before attachment never activates a discount.
          const { campaign } = await admin<{ campaign: { id: string } }>(
            "/campaigns",
            {
              name: `Offer window: ${input.code}`,
              campaign_identifier:
                "offer-window-" + randomUUID().replaceAll("-", ""),
              ...schedule,
            },
          );
          await admin(`/promotions/${id}`, { campaign_id: campaign.id });
        }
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
