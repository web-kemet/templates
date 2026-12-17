import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import IyzicoProvider from "./service";
// Deliberately unregistered: public data must not supply the trusted cart projection.
export default ModuleProvider(Modules.PAYMENT, { services: [IyzicoProvider] });
