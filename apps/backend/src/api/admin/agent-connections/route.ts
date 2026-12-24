import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { merchantClaims } from "../../../lib/merchant-email/session-fence";
import { confirmFreshConnectionStepup } from "../../../lib/payment-connection/stepup";
import {
  AgentError,
  enabled,
  record,
} from "../../../lib/merchant-agent/policy";
import {
  createConnection,
  agentCreateBudget,
  dismissProposal,
  readConnections,
  revokeConnection,
} from "../../../lib/merchant-agent/service";
function owner(req: AuthenticatedMedusaRequest) {
  enabled();
  const c = merchantClaims(req);
  if (
    process.env.MERCHANT_AUTH_SECURITY_ENABLED !== "true" ||
    !c ||
    c.purpose ||
    c.actor_type !== "user" ||
    !c.actor_id ||
    !c.auth_identity_id ||
    req.auth_context?.actor_id !== c.actor_id ||
    req.auth_context?.auth_identity_id !== c.auth_identity_id
  )
    throw new AgentError(403, "merchant_required");
  return c;
}
function fail(res: MedusaResponse, error: unknown) {
  return res.status(error instanceof AgentError ? error.status : 503).json({
    code:
      error instanceof AgentError ? error.code : "agent_management_unavailable",
  });
}
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const c = owner(req);
    return res.json(await readConnections(req.scope, c.actor_id!));
  } catch (e) {
    return fail(res, e);
  }
}
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const c = owner(req),
      b = record(req.body, [
        "operation",
        "name",
        "can_propose",
        "password",
        "mfa_code",
        "id",
      ]);
    if (b.operation === "dismiss")
      return res.json(await dismissProposal(req.scope, c.actor_id!, b.id));
    if (b.operation === "revoke")
      return res.json(await revokeConnection(req.scope, c.actor_id!, b.id));
    if (b.operation !== "create") throw new AgentError(400, "invalid_request");
    await agentCreateBudget(req.scope, c.actor_id!);
    const user = await req.scope
      .resolve(Modules.USER)
      .retrieveUser(c.actor_id!);
    await confirmFreshConnectionStepup(
      req.scope.resolve(Modules.AUTH),
      c.auth_identity_id!,
      user.email,
      b.password,
      b.mfa_code,
    );
    return res.status(201).json(
      await createConnection(req.scope, c.actor_id!, {
        name: b.name,
        can_propose: b.can_propose,
      }),
    );
  } catch (e) {
    return fail(res, e);
  }
}
