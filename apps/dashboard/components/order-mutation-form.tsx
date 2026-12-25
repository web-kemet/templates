"use client";
import type { ComponentProps, ReactNode } from "react";
import { useFormStatus } from "react-dom";
function PendingFields({
  locale,
  children,
}: {
  locale: "en" | "ar" | "tr";
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <fieldset
      className="m-product-fields"
      disabled={pending}
      aria-busy={pending}
      aria-label={
        locale === "ar"
          ? "تأكيد إجراء الطلب"
          : locale === "tr"
            ? "Sipariş işlemini onayla"
            : "Confirm order action"
      }
      data-order-pending={pending ? "true" : "false"}
    >
      {children}
    </fieldset>
  );
}
/** Native submit/origin checks are unchanged; no retry, credential retention or new command. */
export function OrderMutationForm({
  locale,
  children,
  ...props
}: ComponentProps<"form"> & { locale: "en" | "ar" | "tr" }) {
  return (
    <form {...props} data-order-mutation>
      <PendingFields locale={locale}>{children}</PendingFields>
    </form>
  );
}
