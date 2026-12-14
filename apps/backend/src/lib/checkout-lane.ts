import { createHash } from "node:crypto";

/** One deterministic lane shared by cart routes, linked collections and handoff. */
export function checkoutCartLane(cartId: string): string {
  if (!/^cart_[A-Za-z0-9]+$/.test(cartId))
    throw Error("Invalid checkout cart identity");
  return `cart-write-v1:${createHash("sha256").update(cartId).digest("hex")}`;
}

export type CheckoutWriteTarget =
  | { kind: "handoff" }
  | { kind: "cart"; cartId: string }
  | { kind: "collection"; collectionId: string }
  | { kind: "unrelated" };

/** Reject ambiguous encodings rather than choosing a different lane from Express. */
export function checkoutWriteTarget(
  rawUrl: string,
  body: unknown,
): CheckoutWriteTarget {
  const raw = rawUrl.split("?")[0];
  const path = decodeURIComponent(raw);
  if (
    path !== raw ||
    /[\\\x00-\x20\x7f%]/.test(path) ||
    path.includes("//") ||
    path.split("/").some((p) => p === "." || p === "..")
  )
    throw Error("Ambiguous Store write path");
  const normalized = path.replace(/\/$/, "");
  if (
    [
      "/store/nowpayments/handoff",
      "/store/nowpayments/complete",
      "/store/nowpayments/status",
    ].includes(normalized)
  )
    return { kind: "handoff" };
  // New-cart creation has no existing payable invoice. Subsequent writes use its ID.
  if (normalized === "/store/carts") return { kind: "unrelated" };
  if (normalized.startsWith("/store/carts/")) {
    const cartId = normalized.split("/")[3];
    checkoutCartLane(cartId);
    return { kind: "cart", cartId };
  }
  if (normalized === "/store/payment-collections") {
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw Error("Missing cart identity");
    const cartId = (body as Record<string, unknown>).cart_id;
    if (typeof cartId !== "string") throw Error("Missing cart identity");
    checkoutCartLane(cartId);
    return { kind: "cart", cartId };
  }
  if (normalized.startsWith("/store/payment-collections/")) {
    const collectionId = normalized.split("/")[3];
    if (!/^pay_col_[A-Za-z0-9]+$/.test(collectionId))
      throw Error("Invalid collection identity");
    return { kind: "collection", collectionId };
  }
  return { kind: "unrelated" };
}
