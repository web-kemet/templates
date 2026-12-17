import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import { MerchantNowpaymentsProvider } from "./service";
export default ModuleProvider(Modules.PAYMENT, {
  services: [MerchantNowpaymentsProvider],
});
