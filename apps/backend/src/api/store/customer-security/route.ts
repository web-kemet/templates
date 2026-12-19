import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { customerEmailIdentity } from "../../../lib/customer-email/service";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.auth_context?.actor_type !== "customer")
    return res.status(401).json({ code: "sign_in_required" });
  try {
    const customer = await req.scope
      .resolve(Modules.CUSTOMER)
      .retrieveCustomer(req.auth_context.actor_id);
    const { auth, identity } = await customerEmailIdentity(
      req.scope,
      customer.email,
    );
    if (identity.id !== req.auth_context.auth_identity_id) throw Error();
    const records = await auth.listAuthVerifications(
      {
        auth_identity_id: identity.id,
        entity_id: customer.email,
        entity_type: "customer_email",
      },
      { take: 2 },
    );
    return res.json({
      email_verified: records.length === 1 && !!records[0].verified_at,
    });
  } catch {
    return res.status(503).json({ code: "security_status_unavailable" });
  }
}
