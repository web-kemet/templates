"use client";
import { useActionState, useEffect, useState } from "react";
import { addToCartAction, confirmCartItem } from "../lib/actions";
import { cartFeedback } from "../lib/cart-validation";
export function AddToCartForm({
  locale,
  className,
  children,
}: {
  locale: "ar" | "en";
  className?: string;
  children: React.ReactNode;
}) {
  const [state, action] = useActionState(addToCartAction, {
    status: "idle",
    variant: "",
    receipt: "",
  });
  const [verification, setVerification] = useState({
    receipt: "",
    result: "pending",
  });
  useEffect(() => {
    if (state.status !== "success") return;
    let active = true;
    confirmCartItem(state.variant)
      .then((result) => {
        if (active) setVerification({ receipt: state.receipt, result });
      })
      .catch(() => {
        if (active)
          setVerification({ receipt: state.receipt, result: "unavailable" });
      });
    return () => {
      active = false;
    };
  }, [state.receipt, state.status, state.variant]);
  const status =
    state.status === "success"
      ? verification.receipt !== state.receipt
        ? "checking"
        : verification.result === "verified"
          ? "success"
          : verification.result === "missing-session"
            ? "storage-blocked"
            : "unverified"
      : state.status;
  return (
    <form action={action} className={className}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="operation" value="add" />
      {children}
      <div
        className="f-add-feedback"
        role={
          status === "error" ||
          status === "storage-blocked" ||
          status === "unverified"
            ? "alert"
            : "status"
        }
        aria-atomic="true"
      >
        {status === "checking" ? (
          <>
            <span>
              {locale === "ar"
                ? "جارٍ التحقّق من السلّة…"
                : "Checking your cart…"}
            </span>
            <span>
              {" "}
              <a href={`/${locale}/cart`}>
                {locale === "ar"
                  ? "عرض السلّة للتحقّق من المنتجات"
                  : "Open your cart to check your items"}
              </a>
            </span>
          </>
        ) : status === "unverified" ? (
          <span>
            {locale === "ar"
              ? "تعذّر التحقّق من السلّة. تحقّق من اتصالك ثم افتح السلّة لمراجعة المنتجات قبل إعادة الإضافة."
              : "We couldn’t verify your cart. Check your connection and review your cart before adding again."}{" "}
            <a href={`/${locale}/cart`}>
              {locale === "ar" ? "عرض السلّة" : "View cart"}
            </a>
          </span>
        ) : status === "storage-blocked" ? (
          <>
            <span>
              {locale === "ar"
                ? "لم يحتفظ المتصفح بجلسة السلّة داخل المعاينة. افتح المتجر في تبويب مستقل ثم أضف المنتجات هناك."
                : "Your browser did not keep the cart session in this preview. Open the store in its own tab, then add your items there."}
            </span>{" "}
            <a
              href={`/${locale}/shop`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {locale === "ar"
                ? "فتح المتجر في تبويب مستقل"
                : "Open store in its own tab"}
            </a>
          </>
        ) : (
          status !== "idle" && (
            <>
              <span>
                {cartFeedback(
                  locale === "ar",
                  status === "error" ? "add" : undefined,
                  status === "success" ? "add" : undefined,
                )}
              </span>
              {status === "success" && (
                <>
                  {" "}
                  <a href={`/${locale}/cart`}>
                    {locale === "ar" ? "عرض السلّة" : "View cart"}
                  </a>
                </>
              )}
            </>
          )
        )}
      </div>
    </form>
  );
}
