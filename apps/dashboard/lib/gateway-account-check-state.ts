export type GatewayAccountCheck = {
  gateway: "stripe" | "iyzico" | "moyasar";
  environment: "test" | "live";
  draft_revision: number;
  configured: boolean;
  available: boolean;
  result:
    | "not_checked"
    | "read_confirmed"
    | "read_rejected"
    | "unavailable"
    | "expired";
  checked_at: string | null;
  scope: "account_read_only";
  activation_allowed: false;
};
export function parseGatewayAccountCheck(raw: unknown): GatewayAccountCheck {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid account evidence");
  const b = raw as GatewayAccountCheck;
  if (
    !["stripe", "iyzico", "moyasar"].includes(b.gateway) ||
    !["test", "live"].includes(b.environment) ||
    !Number.isSafeInteger(b.draft_revision) ||
    b.draft_revision < 0 ||
    b.draft_revision >= 2147483647 ||
    typeof b.configured !== "boolean" ||
    typeof b.available !== "boolean" ||
    ![
      "not_checked",
      "read_confirmed",
      "read_rejected",
      "unavailable",
      "expired",
    ].includes(b.result) ||
    b.scope !== "account_read_only" ||
    b.activation_allowed !== false ||
    (b.checked_at !== null &&
      (typeof b.checked_at !== "string" ||
        !Number.isFinite(Date.parse(b.checked_at))))
  )
    throw Error("Invalid account evidence");
  return {
    gateway: b.gateway,
    environment: b.environment,
    draft_revision: b.draft_revision,
    configured: b.configured,
    available: b.available,
    result: b.result,
    checked_at: b.checked_at,
    scope: b.scope,
    activation_allowed: false,
  };
}
export type GatewayAccountCheckState = {
  status: GatewayAccountCheck;
  attempt: number;
  notice?: "checked" | "error";
};
