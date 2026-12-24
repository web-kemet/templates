import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  authenticEvent,
  monitoringConfiguration,
  parseEvents,
} from "../../../../lib/email-monitoring/policy";
import {
  monitoringDb,
  recordEvents,
} from "../../../../lib/email-monitoring/service";
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store");
  let config;
  try {
    config = monitoringConfiguration();
  } catch {
    return res.status(503).json({ code: "email_monitoring_unavailable" });
  }
  if (!config)
    return res.status(503).json({ code: "email_monitoring_disabled" });
  if (!authenticEvent(req.headers.authorization, config.token))
    return res.status(401).json({ code: "unauthorized" });
  let events;
  try {
    events = parseEvents(req.body);
  } catch {
    return res.status(400).json({ code: "invalid_email_events" });
  }
  try {
    await recordEvents(monitoringDb(req.scope), events);
    return res.status(204).send();
  } catch {
    return res.status(503).json({ code: "email_monitoring_unavailable" });
  }
}
