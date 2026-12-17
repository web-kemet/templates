import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import { MerchantMoyasarProvider } from "../service";
export default ModuleProvider(Modules.PAYMENT, {
  services: [MerchantMoyasarProvider],
});
