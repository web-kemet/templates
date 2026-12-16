import { assertConnectionWriteRequest } from "../../../lib/payment-connection/write-request";
import { connectionCommand } from "../../../lib/payment-connection/commands";
import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  connectionOwner,
  confirmConnectionPassword,
} from "../../../lib/payment-connection/access";
import {
  admitConnectionStepup,
  readConnectionDraft,
  saveConnectionDraft,
} from "../../../lib/payment-connection/repository";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req);
    return res.json(await readConnectionDraft(req.scope));
  } catch {
    return res
      .status(403)
      .json({ code: "draft_setup_unavailable_or_forbidden" });
  }
}
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    assertConnectionWriteRequest(req.headers);
    await connectionOwner(req);
    const b = connectionCommand("save", req.body);
    await admitConnectionStepup(req.scope);
    const actor = await confirmConnectionPassword(
      req,
      b.password,
      b.mfa_code ?? "",
    );
    return res.json(
      await saveConnectionDraft(
        req.scope,
        actor,
        b.revision,
        b.api_key,
        b.ipn_secret,
      ),
    );
  } catch {
    // Do not serialize auth/provider errors, request values, ciphertext or secret fragments.
    return res
      .status(409)
      .json({ code: "draft_requires_reload_reauthentication_or_review" });
  }
}
