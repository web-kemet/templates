export function merchantSelectionCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid merchant selection command");
  const b = raw as Record<string, unknown>;
  const common = ["operation", "password", "mfa_code"],
    keys =
      b.operation === "verify"
        ? [...common, "gateway", "draft_revision"]
        : b.operation === "enable" || b.operation === "rotate"
          ? [...common, "gateway", "draft_revision", "revision", "confirmation"]
          : b.operation === "disable"
            ? [...common, "revision", "confirmation"]
            : [];
  if (
    !keys.length ||
    Object.keys(b).sort().join() !== keys.sort().join() ||
    typeof b.password !== "string" ||
    !b.password ||
    b.password.length > 128 ||
    typeof b.mfa_code !== "string" ||
    (b.mfa_code !== "" && !/^[0-9]{6,8}$/.test(b.mfa_code))
  )
    throw Error("Invalid merchant selection command");
  if (
    b.operation !== "disable" &&
    (typeof b.gateway !== "string" ||
      !["stripe", "iyzico", "moyasar"].includes(b.gateway) ||
      !Number.isSafeInteger(b.draft_revision) ||
      Number(b.draft_revision) < 1)
  )
    throw Error("Saved test credentials required");
  if (
    b.operation !== "verify" &&
    (!Number.isSafeInteger(b.revision) ||
      Number(b.revision) < 0 ||
      Number(b.revision) >= 2147483647 ||
      b.confirmation !==
        (b.operation === "enable"
          ? "enable_test_checkout"
          : b.operation === "rotate"
            ? "rotate_test_checkout_credentials"
            : "disable_new_checkouts"))
  )
    throw Error("Explicit checkout confirmation/revision required");
  return {
    operation: b.operation as "verify" | "enable" | "rotate" | "disable",
    gateway: b.gateway as "stripe" | "iyzico" | "moyasar",
    draft_revision: b.draft_revision as number,
    revision: b.revision as number,
    password: b.password,
    mfa_code: b.mfa_code,
  };
}
