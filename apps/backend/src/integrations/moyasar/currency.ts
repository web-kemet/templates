import type { BigNumberInput } from "@medusajs/framework/types";
import { BigNumber, MathBN } from "@medusajs/framework/utils";

const digits: Record<string, number> = {
  SAR: 2,
  AED: 2,
  BHD: 3,
  KWD: 3,
  QAR: 2,
  USD: 2,
};
export function fractionDigits(currency: string): number {
  const value = digits[currency.toUpperCase()];
  if (value === undefined) throw new Error("Unsupported Moyasar currency");
  return value;
}
export function toMinorUnits(amount: BigNumberInput, currency: string): number {
  const precision = fractionDigits(currency);
  const scaled = new BigNumber(MathBN.mult(amount, 10 ** precision)).numeric;
  if (!Number.isSafeInteger(scaled) || scaled <= 0)
    throw new Error("Moyasar amount is not representable in minor units");
  // Reject rather than silently round the provider's three-decimal trailing-zero rule.
  if (precision === 3 && scaled % 10 !== 0)
    throw new Error(
      "Moyasar three-decimal currency amounts require a trailing zero",
    );
  return scaled;
}
export function fromMinorUnits(amount: number, currency: string): number {
  const precision = fractionDigits(currency);
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    (precision === 3 && amount % 10 !== 0)
  )
    throw new Error("Invalid Moyasar minor amount");
  return new BigNumber(MathBN.div(amount, 10 ** precision)).numeric;
}
