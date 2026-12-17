import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import {
  connectionOwner,
  confirmConnectionPassword,
} from "../../../lib/payment-connection/access";
import { assertConnectionWriteRequest } from "../../../lib/payment-connection/write-request";
import { admitConnectionStepup } from "../../../lib/payment-connection/repository";
import {
  readMerchantSelection,
  changeMerchantSelection,
  merchantCheckoutInstallation,
} from "../../../lib/payment-connection/merchant-checkout";
import { verifyMerchantGateway } from "../../../lib/payment-connection/merchant-probe";
import { merchantSelectionCommand } from "../../../lib/payment-connection/merchant-selection-command";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req);
    const { vault } = merchantCheckoutInstallation(),
      db = req.scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION),
      selection = await readMerchantSelection(req.scope);
    const drafts = await db("merchant_gateway_draft").where({
      environment: "test",
    });
    const gateways: {
      gateway: string;
      draft_revision: number;
      configured: boolean;
      verification: string;
      verification_fresh: boolean;
    }[] = [];
    for (const gateway of ["stripe", "iyzico", "moyasar"]) {
      const draft = drafts.find((row) => row.gateway === gateway);
      const check = draft?.credential_version_id
        ? await db("merchant_gateway_verification")
            .where({
              installation_id: vault.installation,
              gateway,
              credential_version_id: draft.credential_version_id,
            })
            .orderBy("created_at", "desc")
            .first()
        : null;
      gateways.push({
        gateway,
        draft_revision: draft?.revision ?? 0,
        configured: draft?.state === "configured",
        verification: check?.result ?? "not_checked",
        verification_fresh: Boolean(
          check &&
          Date.now() - new Date(check.created_at).getTime() < 15 * 60 * 1000,
        ),
      });
    }
    return res.json({
      ...selection,
      gateways,
      nowpayments: {
        activation_allowed: false,
        reason: "use_separate_isolated_staging_controls_when_installed",
      },
    });
  } catch {
    return res
      .status(403)
      .json({ code: "merchant_checkout_unavailable_or_forbidden" });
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
    merchantCheckoutInstallation();
    const command = merchantSelectionCommand(req.body);
    await admitConnectionStepup(req.scope);
    const actor = await confirmConnectionPassword(
      req,
      command.password,
      command.mfa_code,
    );
    if (command.operation === "verify")
      return res.json(
        await verifyMerchantGateway(
          req.scope,
          command.gateway,
          actor,
          command.draft_revision,
        ),
      );
    return res.json(
      await changeMerchantSelection(req.scope, actor, {
        ...command,
        operation: command.operation,
      }),
    );
  } catch {
    return res.status(409).json({
      code: "merchant_selection_requires_reload_reauthentication_or_review",
    });
  }
}
