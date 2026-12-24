"use client";
import { useSearchParams } from "next/navigation";
import { message } from "@bubbles/locale/merchant-messages";
export function ProductMessage({
  locale,
}: {
  locale: "en" | "ar" | "tr";
  query?: Record<string, string | undefined>;
}) {
  // Read the current URL, not stale server props after an inline save failure.
  const query = useSearchParams();
  return (
    <>
      {query.get("error") && (
        <p role="alert" className="m-notice">
          {message(locale, "m0347")}
        </p>
      )}
      {query.get("saved") && (
        <p role="status" className="m-notice" data-product-saved>
          {message(locale, "m0348")}
        </p>
      )}
    </>
  );
}
