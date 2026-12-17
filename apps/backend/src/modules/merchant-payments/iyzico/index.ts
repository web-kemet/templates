import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import { MerchantIyzicoProvider } from "../service";
export default ModuleProvider(Modules.PAYMENT, {
  services: [MerchantIyzicoProvider],
});
