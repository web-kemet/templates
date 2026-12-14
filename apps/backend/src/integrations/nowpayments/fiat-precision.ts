// Target shop currency precision only; no claim NOWPayments supports each currency.
export const nowpaymentsFiatPrecision: Readonly<Record<string, number>> = {
  usd: 2,
  eur: 2,
  gbp: 2,
  cad: 2,
  sar: 2,
  aed: 2,
  qar: 2,
  bhd: 3,
  omr: 3,
  jod: 3,
  try: 2,
};
