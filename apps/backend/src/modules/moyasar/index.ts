import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import MoyasarProvider from "./service";

// Intentionally not registered in medusa-config.ts until release gates pass.
export default ModuleProvider(Modules.PAYMENT, { services: [MoyasarProvider] });
