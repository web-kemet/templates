import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import MerchantSendgridService from "./service";
export default ModuleProvider(Modules.NOTIFICATION, {
  services: [MerchantSendgridService],
});
