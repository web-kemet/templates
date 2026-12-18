"use client";
import { useParams } from "next/navigation";
import { merchantLocale } from "@bubbles/locale/merchant";
import { message } from "@bubbles/locale/merchant-messages";
export default function NotFound() {
  const locale = merchantLocale(useParams().locale);
  return (
    <main className="m-login">
      <section className="m-panel">
        <h1>{message(locale, "notFound")}</h1>
        <a href={`/${locale}`}>{message(locale, "returnDashboard")}</a>
      </section>
    </main>
  );
}
