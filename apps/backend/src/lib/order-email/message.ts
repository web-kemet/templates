import { merchantEmail } from "../merchant-email/configuration";
import { checkoutFiatMinorUnits } from "../checkout-persistence/fiat-amount";
import {
  checkoutOrderQuote,
  checkoutOrderQuoteHash,
} from "../checkout-persistence/order-quote";
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
/** A receipt for the original recorded payment, not a tax invoice or a live order-status claim. */
export type PaidEmailSource = {
  quote: ReturnType<typeof checkoutOrderQuote>;
  quote_hash: string;
  cart_id: string;
  email: string;
  currency_code: string;
  order_id: string;
  display_id: number | string | null;
};
export function paidOrderMessage(row: PaidEmailSource, storeName: string) {
  const q = row.quote;
  if (
    !q ||
    checkoutOrderQuoteHash({
      id: row.cart_id,
      ...q.header,
      ...q.totals,
      shipping_address: q.shipping_address,
      billing_address: q.billing_address,
      items: q.items,
      shipping_methods: q.shipping_methods,
      credit_lines: q.credit_lines,
    }) !== row.quote_hash ||
    q.header.email !== row.email ||
    q.header.currency_code !== row.currency_code
  )
    throw Error("Invalid paid order message source");
  return originalPaymentMessage(
    {
      order_id: row.order_id,
      display_id: row.display_id,
      email: q.header.email,
      currency: q.header.currency_code,
      amount: q.totals.total,
      locale: q.header.locale,
    },
    storeName,
  );
}
export type OriginalPaymentSource = {
  order_id: string;
  display_id: string | number | null;
  email: unknown;
  currency: unknown;
  amount: unknown;
  locale: unknown;
};
export function originalPaymentMessage(
  row: OriginalPaymentSource,
  storeName: string,
) {
  const to = merchantEmail(row.email),
    currency = row.currency,
    amount = row.amount;
  if (typeof currency !== "string" || typeof amount !== "string")
    throw Error("Invalid paid order message source");
  const units = checkoutFiatMinorUnits(amount, currency);
  if (
    units === null ||
    units === "0" ||
    !/^order_[A-Za-z0-9]+$/.test(row.order_id)
  )
    throw Error("Invalid paid order message source");
  const ar = String(row.locale || "").split("-")[0] === "ar";
  const ref = String(row.display_id || row.order_id);
  if (ref.length > 160 || /[\x00-\x1f]/.test(ref))
    throw Error("Invalid paid order reference");
  const subject = ar ? "تم تسجيل دفعتك" : "Your payment was recorded";
  const lines = ar
    ? [
        storeName,
        `مرجع الطلب: ${ref}`,
        `الدفعة الأصلية المسجلة: ${amount} ${currency.toUpperCase()}`,
        "هذه رسالة تأكيد للدفعة الأصلية وليست فاتورة ضريبية أو تأكيد شحن.",
      ]
    : [
        storeName,
        `Order reference: ${ref}`,
        `Original payment recorded: ${amount} ${currency.toUpperCase()}`,
        "This confirms the original payment; it is not a tax invoice or shipping confirmation.",
      ];
  return {
    to,
    message: {
      subject,
      textContent: [subject, ...lines].join("\n\n"),
      htmlContent: `<!doctype html><html lang="${ar ? "ar" : "en"}" dir="${ar ? "rtl" : "ltr"}"><body style="font-family:Arial,sans-serif;color:#123C42;background:#FCFDFD;padding:24px"><h1>${subject}</h1>${lines.map((line) => `<p>${escape(line)}</p>`).join("")}</body></html>`,
    },
  };
}
