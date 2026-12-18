"use client";
import { message } from "@bubbles/locale/merchant-messages";
import { useEffect, useState } from "react";
export function MerchantCookieProbe({
  locale,
}: {
  locale: "en" | "ar" | "tr";
}) {
  const ar = locale === "ar";
  const [result, setResult] = useState<string>("checking");
  useEffect(() => {
    let active = true;
    const secure = location.protocol === "https:";
    const attributes = `; Path=/; Max-Age=60; SameSite=${secure ? "None" : "Lax"}${secure ? "; Secure; Partitioned" : ""}`;
    async function run() {
      try {
        document.cookie = `_bubbles_probe_js=1${attributes}`;
        const browserReadable = document.cookie
          .split(";")
          .some((c) => c.trim() === "_bubbles_probe_js=1");
        const send = async (phase: string) => {
          const response = await fetch("/api/merchant/probe", {
            method: "POST",
            credentials: "include",
            cache: "no-store",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ phase, browserReadable }),
          });
          if (!response.ok) throw new Error();
          return response.json();
        };
        await send("issue");
        const report = await send("report");
        if (active)
          setResult(
            !browserReadable
              ? "browser-storage"
              : !report.jsCookieReturned
                ? "request-transport"
                : !report.httpCookieReturned
                  ? "response-cookie"
                  : "working",
          );
      } catch {
        if (active) setResult("unavailable");
      } finally {
        document.cookie = `_bubbles_probe_js=; Path=/; Max-Age=0; SameSite=${secure ? "None" : "Lax"}${secure ? "; Secure; Partitioned" : ""}`;
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);
  const labels: Record<string, [string, string, string]> = {
    checking: [
      message("en", "m0877"),
      message("ar", "m0877"),
      message("tr", "m0877"),
    ],
    working: [
      message("en", "m0878"),
      message("ar", "m0878"),
      message("tr", "m0878"),
    ],
    "browser-storage": [
      message("en", "m0879"),
      message("ar", "m0879"),
      message("tr", "m0879"),
    ],
    "request-transport": [
      message("en", "m0880"),
      message("ar", "m0880"),
      message("tr", "m0880"),
    ],
    "response-cookie": [
      message("en", "m0881"),
      message("ar", "m0881"),
      message("tr", "m0881"),
    ],
    unavailable: [
      message("en", "m0882"),
      message("ar", "m0882"),
      message("tr", "m0882"),
    ],
  };
  return (
    <aside className="m-notice" data-cookie-probe={result}>
      <strong>{message(locale, "m0133")}</strong>
      <p role="status">{labels[result][locale === "tr" ? 2 : ar ? 1 : 0]}</p>
      <small>{message(locale, "m0134")}</small>
    </aside>
  );
}
