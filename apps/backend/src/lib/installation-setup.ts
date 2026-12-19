import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { commerceSettings } from "./commerce-settings";
import { shippingSetup, simpleFlatRate } from "./shipping-setup";
import { brandRecord } from "./brand-settings";
export async function installationSetup(scope: MedusaContainer) {
  const check = async (fn: () => Promise<boolean>) => {
    try {
      return (await fn()) ? "configured" : "needs_setup";
    } catch {
      return "unavailable";
    }
  };
  const [branding, commerce, shipping, catalog] = await Promise.all([
    check(async () => {
      const { store } = await brandRecord(scope);
      const b = store.metadata?.platform_brand as
        Record<string, unknown> | undefined;
      return (
        !!b &&
        typeof b.name_en === "string" &&
        !!b.name_en.trim() &&
        typeof b.email === "string" &&
        !!b.email.trim()
      );
    }),
    check(async () => {
      const c = await commerceSettings(scope);
      const market = c.regions.find((r) => r.id === c.effective?.region_id);
      return !!c.effective && !!market?.countries?.length;
    }),
    check(async () => {
      const s = await shippingSetup(scope);
      return (
        s.locations.length === 1 &&
        s.options.some((o) => simpleFlatRate(o, s.currencies))
      );
    }),
    check(async () => {
      const products = await scope
        .resolve(Modules.PRODUCT)
        .listProducts({ status: "published" }, { take: 1 });
      return products.length > 0;
    }),
  ]);
  // These are evidence of configuration, not checkout eligibility or an approval.
  return {
    steps: [
      { id: "branding", state: branding },
      { id: "commerce", state: commerce },
      { id: "shipping", state: shipping },
      { id: "catalog", state: catalog },
    ],
    deployment_accepted: false,
  };
}
