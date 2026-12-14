import { createHmac, timingSafeEqual } from "node:crypto";

// NOWPayments canonicalization: recursively sort object keys, preserve array order.
// No route calls this yet; authenticity alone is not payment/order authorization.
function sortedJson(value: unknown, depth = 0): unknown {
  if (depth > 16) throw new Error("IPN nesting limit");
  if (value === null || typeof value === "string" || typeof value === "boolean")
    return value;
  if (
    typeof value === "number" &&
    Number.isFinite(value) &&
    (!Number.isInteger(value) || Number.isSafeInteger(value))
  )
    return value;
  if (Array.isArray(value)) {
    if (value.length > 2048) throw new Error("IPN array limit");
    return value.map((item) => sortedJson(item, depth + 1));
  }
  if (
    typeof value !== "object" ||
    Object.getPrototypeOf(value) !== Object.prototype
  )
    throw new Error("IPN must contain JSON values only");
  const keys = Object.keys(value);
  if (keys.length > 2048) throw new Error("IPN key limit");
  const result = Object.create(null) as Record<string, unknown>;
  for (const key of keys.sort())
    result[key] = sortedJson(
      (value as Record<string, unknown>)[key],
      depth + 1,
    );
  return result;
}
export function verifyNowpaymentsIpn(
  payload: unknown,
  signature: unknown,
  secret: string,
): boolean {
  if (
    typeof signature !== "string" ||
    !/^[a-fA-F0-9]{128}$/.test(signature) ||
    typeof secret !== "string" ||
    secret.trim().length < 32 ||
    !payload ||
    Array.isArray(payload) ||
    typeof payload !== "object"
  )
    return false;
  try {
    const canonical = JSON.stringify(sortedJson(payload));
    if (Buffer.byteLength(canonical) > 65536) return false;
    const expected = createHmac("sha512", secret.trim())
      .update(canonical)
      .digest();
    return timingSafeEqual(expected, Buffer.from(signature, "hex"));
  } catch {
    return false;
  }
}
