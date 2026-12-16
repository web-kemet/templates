import { validateGatewaySecrets } from "./vault";
export type ConnectionCommandKind = "save" | "disable" | "check";
type ParsedBase = { revision: number; password: string; mfa_code: string };
export function connectionCommand(
  kind: "save",
  body: unknown,
): ParsedBase & { api_key: string; ipn_secret: string };
export function connectionCommand(
  kind: "disable" | "check",
  body: unknown,
): ParsedBase;
export function connectionCommand(kind: ConnectionCommandKind, body: unknown) {
  if (
    !["save", "disable", "check"].includes(kind) ||
    !body ||
    Array.isArray(body) ||
    typeof body !== "object" ||
    Object.getPrototypeOf(body) !== Object.prototype
  )
    throw Error("Invalid connection command");
  const b = body as Record<string, unknown>;
  const fields =
    kind === "save"
      ? ["api_key", "ipn_secret", "password", "revision"]
      : ["confirmation", "password", "revision"];
  if (Object.prototype.hasOwnProperty.call(b, "mfa_code"))
    fields.push("mfa_code");
  if (
    Object.keys(b).sort().join() !== fields.sort().join() ||
    !Number.isSafeInteger(b.revision) ||
    Number(b.revision) < 0 ||
    Number(b.revision) >= 2147483647 ||
    typeof b.password !== "string" ||
    !b.password ||
    b.password.length > 128 ||
    (Object.prototype.hasOwnProperty.call(b, "mfa_code") &&
      (typeof b.mfa_code !== "string" ||
        (b.mfa_code !== "" && !/^[0-9]{6,8}$/.test(b.mfa_code))))
  )
    throw Error("Invalid connection command");
  const base = {
    revision: b.revision as number,
    password: b.password,
    mfa_code: (b.mfa_code ?? "") as string,
  };
  if (kind === "save")
    return { ...base, ...validateGatewaySecrets(b.api_key, b.ipn_secret) };
  if (
    b.confirmation !==
    (kind === "disable" ? "disable_draft" : "check_merchant_read")
  )
    throw Error("Invalid connection command");
  return base;
}
