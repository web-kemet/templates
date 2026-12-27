export type EmailSettings = {
  revision: number;
  state: "unconfigured" | "configured" | "checked" | "active" | "disabled";
  provider: "brevo" | "sendgrid" | null;
  sender: string;
  checked_at: string | null;
};
export type EmailSettingsState = {
  settings: EmailSettings;
  attempt: number;
  notice?: "saved" | "checked" | "activated" | "disabled" | "error";
};
export function parseEmailSettings(value: unknown): EmailSettings {
  const b = value as EmailSettings;
  if (
    !b ||
    !Number.isSafeInteger(b.revision) ||
    b.revision < 0 ||
    !["unconfigured", "configured", "checked", "active", "disabled"].includes(
      b.state,
    ) ||
    ![null, "brevo", "sendgrid"].includes(b.provider) ||
    typeof b.sender !== "string" ||
    b.sender.length > 254 ||
    (b.checked_at !== null &&
      (typeof b.checked_at !== "string" ||
        !Number.isFinite(Date.parse(b.checked_at))))
  )
    throw Error("Invalid email settings");
  return {
    revision: b.revision,
    state: b.state,
    provider: b.provider,
    sender: b.sender,
    checked_at: b.checked_at,
  };
}
