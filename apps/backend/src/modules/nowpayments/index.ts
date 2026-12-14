import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import NowpaymentsProvider from "./service";
// Deliberately absent from medusa-config.ts until release acceptance.
export default ModuleProvider(Modules.PAYMENT, {
  services: [NowpaymentsProvider],
});
