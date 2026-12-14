import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { MedusaError } from "@medusajs/framework/utils";
import { ledger } from "./payment-ledger";

export async function claimNowpaymentsBinding(
  scope: MedusaContainer,
  attemptId: string,
  accountHash: string,
  paymentId: string,
) {
  if (
    !/^gat_[a-f0-9]{64}$/.test(attemptId) ||
    !/^[a-f0-9]{64}$/.test(accountHash) ||
    !/^[1-9][0-9]{0,39}$/.test(paymentId)
  )
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Invalid payment binding identity",
    );
  const service = ledger(scope);
  const paymentKey = createHash("sha256")
    .update(JSON.stringify(["nowpayments", accountHash, paymentId]))
    .digest("hex");
  const id = `gpb_${paymentKey}`;
  try {
    await service.createGatewayPaymentBindings({
      id,
      payment_key: paymentKey,
      attempt_id: attemptId,
      payment_id: paymentId,
      account_hash: accountHash,
    });
  } catch (error) {
    const [existing] = await service.listGatewayPaymentBindings(
      { id },
      { take: 1 },
    );
    if (!existing) throw error;
    if (
      existing.attempt_id !== attemptId ||
      existing.payment_id !== paymentId ||
      existing.account_hash !== accountHash
    )
      throw new MedusaError(
        MedusaError.Types.CONFLICT,
        "Provider payment already belongs to a different invoice",
      );
  }
  return id;
}
