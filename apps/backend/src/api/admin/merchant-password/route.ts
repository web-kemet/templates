import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { merchantClaims } from "../../../lib/merchant-email/session-fence";
import { changeOwnPassword } from "../../../lib/change-password";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const claims = merchantClaims(req);
    if (
      !claims ||
      req.auth_context?.actor_type !== "user" ||
      req.auth_context.actor_id !== claims.actor_id ||
      req.auth_context.auth_identity_id !== claims.auth_identity_id
    )
      throw Error();
    return res.json(
      await changeOwnPassword(req.scope, "user", claims, req.body),
    );
  } catch {
    return res
      .status(409)
      .json({ code: "password_change_unavailable", sign_in_again: true });
  }
}
