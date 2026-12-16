import { canonicalCryptoAmount } from "../../integrations/nowpayments/settlement";
import { nowpaymentsFiatPrecision } from "../../integrations/nowpayments/fiat-precision";
/** Convert without rounding. Numeric inputs retain only the precision already present in JS. */
export function checkoutFiatMinorUnits(
  value: unknown,
  currency: unknown,
): string | null {
  if (
    typeof currency !== "string" ||
    !Object.prototype.hasOwnProperty.call(nowpaymentsFiatPrecision, currency)
  )
    return null;
  const source =
    typeof value === "number" && Number.isFinite(value) && value >= 0
      ? String(value)
      : value;
  const canonical = canonicalCryptoAmount(source);
  if (canonical === null) return null;
  const precision = nowpaymentsFiatPrecision[currency];
  const [whole, fraction = ""] = canonical.split(".");
  if (fraction.length > precision) return null;
  const units =
    BigInt(whole) * 10n ** BigInt(precision) +
    BigInt(fraction.padEnd(precision, "0") || "0");
  // Match the existing provider's safe-integer minor-unit ceiling; do not widen it implicitly.
  if (units > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return units.toString();
}
/** Positive, same-currency exact equality only. Invalid values never compare as equal. */
export function checkoutFiatAmountsEqual(
  left: unknown,
  leftCurrency: unknown,
  right: unknown,
  rightCurrency: unknown,
): boolean {
  if (leftCurrency !== rightCurrency) return false;
  const a = checkoutFiatMinorUnits(left, leftCurrency),
    b = checkoutFiatMinorUnits(right, rightCurrency);
  return a !== null && a !== "0" && b !== null && a === b;
}
