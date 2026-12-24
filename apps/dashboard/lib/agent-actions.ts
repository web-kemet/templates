"use server";
import { merchantLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "./medusa-admin";
import { revalidatePath } from "next/cache";
export type AgentConnectionState = {
  status: "idle" | "created" | "error" | "revoked" | "dismissed";
  token?: string;
  expires_at?: string;
};
export async function manageAgent(
  _previous: AgentConnectionState,
  form: FormData,
): Promise<AgentConnectionState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  try {
    if (form.get("confirm") !== "yes") return { status: "error" };
    const operation = String(form.get("operation"));
    const response = await admin<{ token?: string; expires_at?: string }>(
      "/agent-connections",
      operation === "create"
        ? {
            operation,
            name: String(form.get("name") || "").slice(0, 61),
            can_propose: form.get("can_propose") === "yes",
            password: String(form.get("password") || ""),
            mfa_code: String(form.get("mfa_code") || ""),
          }
        : { operation, id: String(form.get("id") || "") },
    );
    revalidatePath(`/${locale}/agents`);
    return operation === "create"
      ? { status: "created", ...response }
      : { status: operation === "dismiss" ? "dismissed" : "revoked" };
  } catch {
    return { status: "error" };
  }
}
