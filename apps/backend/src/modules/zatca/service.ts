import { MedusaService } from "@medusajs/framework/utils"
import { Invoice } from "./models/invoice"
export default class ZatcaModuleService extends MedusaService({ Invoice }) {}
