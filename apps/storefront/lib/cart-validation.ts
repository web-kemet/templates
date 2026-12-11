export const MAX_CART_QUANTITY = 100;
export function cartQuantity(value: FormDataEntryValue | null) {
  const raw = String(value ?? "");
  if (!/^[1-9]\d*$/.test(raw)) throw new Error("Invalid quantity");
  const quantity = Number(raw);
  if (!Number.isSafeInteger(quantity) || quantity > MAX_CART_QUANTITY)
    throw new Error("Invalid quantity");
  return quantity;
}
export function couponCode(value: FormDataEntryValue | null) {
  const code = String(value ?? "").trim();
  if (code.length > 80 || /[\x00-\x1f\x7f]/.test(code))
    throw new Error("Invalid coupon");
  return code;
}
export function couponApplied(
  promotions: { code?: string; is_automatic?: boolean }[] | undefined,
  code: string,
) {
  return !!promotions?.some(
    (promotion) => !promotion.is_automatic && promotion.code === code,
  );
}
export function cartFeedback(ar: boolean, error?: string, saved?: string) {
  const errors: Record<string, [string, string]> = {
    coupon: [
      "That code could not be applied. Check the code and eligibility; review the totals below.",
      "تعذّر تطبيق الرمز. تحقّق من الرمز وشروطه وراجع الإجمالي أدناه.",
    ],
    quantity: [
      "The quantity could not be updated. Choose 1–100 items; available stock may be lower. Your cart has been refreshed.",
      "تعذّر تعديل الكمية. اختر من ١ إلى ١٠٠؛ قد يكون المخزون المتاح أقل. تم تحديث السلّة.",
    ],
    add: [
      "The item could not be added. Check its availability and quantity, then try again.",
      "تعذّرت إضافة المنتج. تحقّق من توفّره والكمية ثم أعد المحاولة.",
    ],
    remove: [
      "The item could not be removed. Refresh your cart and try again.",
      "تعذّرت إزالة المنتج. حدّث السلّة ثم أعد المحاولة.",
    ],
  };
  const successes: Record<string, [string, string]> = {
    add: ["Item added to your cart.", "أُضيف المنتج إلى سلّتك."],
    quantity: [
      "Quantity updated. Totals recalculated.",
      "عُدّلت الكمية وأُعيد حساب الإجمالي.",
    ],
    remove: ["Item removed from your cart.", "أُزيل المنتج من سلّتك."],
    coupon: [
      "Coupon applied. Review your updated totals.",
      "طُبّق الرمز. راجع الإجمالي المحدّث.",
    ],
    "coupon-removed": [
      "Coupon removed. Totals recalculated.",
      "أُزيل الرمز وأُعيد حساب الإجمالي.",
    ],
  };
  return (error ? errors[error] : saved ? successes[saved] : undefined)?.[
    ar ? 1 : 0
  ];
}
