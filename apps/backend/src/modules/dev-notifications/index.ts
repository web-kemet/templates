import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import DevNotificationService from "./service"
export default ModuleProvider(Modules.NOTIFICATION, { services: [DevNotificationService] })
