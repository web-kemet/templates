"use server";
import { offerFormState, type OfferFormState } from "./offer-form-state";
import { merchantLocale } from "@bubbles/locale/merchant";

import { randomUUID } from "node:crypto";
import { offerSchedule, simpleSchedule } from "./promotion-validation";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { admin, requireMerchant } from "./medusa-admin";
import { offerInput, simpleOffer, type Offer } from "./promotion-validation";
async function performOffer(form: FormData, dispatch: () => void) {
  const operation = String(form.get("operation"));
  if (form.get("confirm") !== "yes") throw new Error("Confirmation required");
  if (operation === "create") {
    const input = offerInput(form);
    const schedule = offerSchedule(form);
    dispatch();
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
        dispatch();
        await admin(`/campaigns/${promotion.campaign.id}`, schedule);
      } else if (schedule.starts_at || schedule.ends_at) {
        // Inactive offers only: failure before attachment never activates a discount.
        dispatch();
        const { campaign } = await admin<{ campaign: { id: string } }>(
          "/campaigns",
          {
            name: `Offer window: ${input.code}`,
            campaign_identifier:
              "offer-window-" + randomUUID().replaceAll("-", ""),
            ...schedule,
          },
        );
        dispatch();
        await admin(`/promotions/${id}`, { campaign_id: campaign.id });
      }
      dispatch();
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
      dispatch();
      await admin(`/promotions/${id}`, { status });
    } else throw new Error("Invalid operation");
  }
}
export async function saveOfferState(
  previous: OfferFormState,
  form: FormData,
): Promise<OfferFormState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const state = offerFormState(form, previous?.attempt);
  if (state.fields.length) return state;
  let dispatched = false;
  try {
    await performOffer(form, () => {
      dispatched = true;
    });
  } catch {
    return { ...state, status: dispatched ? "unconfirmed" : "rejected" };
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/discounts?saved=offer`);
}
// Keep the existing one-argument action for integrations/tests using the old form contract.
export async function saveOffer(form: FormData) {
  await saveOfferState(
    { status: "idle", attempt: 0, values: {}, fields: [] },
    form,
  );
  redirect(`/${merchantLocale(form.get("locale"))}/discounts?error=offer`);
}
