import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import { MerchantStripeProvider } from "../service";
export default ModuleProvider(Modules.PAYMENT, {
  services: [MerchantStripeProvider],
});
