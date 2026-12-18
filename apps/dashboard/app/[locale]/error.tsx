"use client";
import { merchantLocale } from "@bubbles/locale/merchant";

import { message } from "@bubbles/locale/merchant-messages";
import { useParams } from "next/navigation";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const locale = merchantLocale(useParams().locale);
  return (
    <main className="m-login">
      <div className="m-panel">
        <h1>{message(locale, "m0578")}</h1>
        <p role="alert">{message(locale, "m0579")}</p>
        <button onClick={reset} className="m-button">
          {message(locale, "m0580")}
        </button>
      </div>
    </main>
  );
}
