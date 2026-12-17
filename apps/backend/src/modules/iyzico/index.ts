import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import IyzicoProvider from "./service";
// Registered only by explicit sandbox checkout config; trusted projections are server-owned.
export default ModuleProvider(Modules.PAYMENT, { services: [IyzicoProvider] });
