"use client";
import { useActionState } from "react";
import { addToCartAction } from "../lib/actions";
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
  const [state, action] = useActionState(addToCartAction, { status: "idle" });
  return (
    <form action={action} className={className}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="operation" value="add" />
      {children}
      <div
        className="f-add-feedback"
        role={state.status === "error" ? "alert" : "status"}
        aria-atomic="true"
      >
        {state.status !== "idle" && (
          <>
            <span>
              {cartFeedback(
                locale === "ar",
                state.status === "error" ? "add" : undefined,
                state.status === "success" ? "add" : undefined,
              )}
            </span>
            {state.status === "success" && (
              <>
                {" "}
                <a href={`/${locale}/cart`}>
                  {locale === "ar" ? "عرض السلّة" : "View cart"}
                </a>
              </>
            )}
          </>
        )}
      </div>
    </form>
  );
}
