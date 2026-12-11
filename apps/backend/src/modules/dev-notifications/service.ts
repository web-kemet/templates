import { randomUUID } from "node:crypto"
import type { Logger, NotificationTypes } from "@medusajs/framework/types"
import { AbstractNotificationProviderService } from "@medusajs/framework/utils"

/** Explicit development sink: never sends email and never logs recipient or message data. */
export default class DevNotificationService extends AbstractNotificationProviderService {
  static identifier = "dev-sink"
  private logger: Logger
  constructor({ logger }: { logger: Logger }) {
    super()
    if (process.env.NODE_ENV === "production") throw new Error("Development notification sink forbidden in production")
    this.logger = logger
  }
  async send(_notification: NotificationTypes.ProviderSendNotificationDTO): Promise<NotificationTypes.ProviderSendNotificationResultsDTO> {
    this.logger.info("Development notification discarded; no email delivery attempted.")
    return { id: `dev-no-delivery-${randomUUID()}` }
  }
}
