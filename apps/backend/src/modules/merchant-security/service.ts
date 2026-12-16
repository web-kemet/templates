import { MerchantSessionFence } from "./models/merchant-session-fence";
import { MedusaService } from "@medusajs/framework/utils";
import { MerchantEmailLimit } from "./models/merchant-email-limit";
export default class MerchantSecurityService extends MedusaService({
  MerchantEmailLimit,
  MerchantSessionFence,
}) {}
