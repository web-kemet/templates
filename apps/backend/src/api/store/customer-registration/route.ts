import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { customerClaims } from "../../../lib/customer-email/session-fence";
import { completeCustomerRegistration } from "../../../lib/customer-registration";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (
      req.auth_context?.actor_type !== "customer" ||
      !req.auth_context.auth_identity_id
    )
      throw Error();
    const claims = customerClaims(req);
    if (
      !claims ||
      claims.purpose ||
      claims.auth_identity_id !== req.auth_context.auth_identity_id
    )
      throw Error();
    await completeCustomerRegistration(
      req.scope,
      req.auth_context.auth_identity_id,
      req.body,
    );
    // Do not return a token, contact data or the pending identity's metadata.
    return res.json({ success: true });
  } catch {
    return res.status(409).json({
      code: "registration_unavailable",
      message:
        "Try signing in. If account setup is still incomplete, contact the store.",
    });
  }
}
