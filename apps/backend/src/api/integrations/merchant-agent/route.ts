import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { AgentError } from "../../../lib/merchant-agent/policy";
import { callAgent } from "../../../lib/merchant-agent/service";
/** Dedicated server-to-server API, not a remotely exposed MCP transport. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (req.headers.origin || Object.keys(req.query).length)
    return res.status(403).json({ code: "server_connection_required" });
  try {
    return res.json(
      await callAgent(req.scope, req.headers.authorization, req.body),
    );
  } catch (e) {
    const status = e instanceof AgentError ? e.status : 503;
    if (status === 429) res.setHeader("Retry-After", "60");
    return res
      .status(status)
      .json({ code: e instanceof AgentError ? e.code : "agent_unavailable" });
  }
}
