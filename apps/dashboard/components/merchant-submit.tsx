"use client";
import { useFormStatus } from "react-dom";
export function MerchantSubmit({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={className || "m-button"}
    >
      {pending ? "…" : children}
    </button>
  );
}
