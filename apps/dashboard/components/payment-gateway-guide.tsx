import { message } from "@bubbles/locale/merchant-messages";
import Link from "next/link";
import { gatewayGuides, gatewayGuide } from "../lib/payment-gateways";

/** Selection is navigation only, never proof of connection or a checkout activation. */
export function PaymentGatewayGuide({
  locale,
  selected,
}: {
  locale: "en" | "ar" | "tr";
  selected?: string;
}) {
  const guide = gatewayGuide(selected);
  return (
    <section className="m-panel" aria-labelledby="gateway-heading">
      <h2 id="gateway-heading">{message(locale, "m0532")}</h2>
      <p>{message(locale, "m0533")}</p>
      <nav
        aria-label={message(locale, "m0534")}
        style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}
      >
        {gatewayGuides.map((item) => (
          <Link
            key={item.id}
            href={`/${locale}/payments?gateway=${item.id}#gateway-steps`}
            aria-current={guide?.id === item.id ? "page" : undefined}
          >
            {item.name}
            {guide?.id === item.id ? message(locale, "m0535") : ""}
          </Link>
        ))}
      </nav>
      {selected && !guide && <p role="alert">{message(locale, "m0536")}</p>}
      {guide ? (
        <div id="gateway-steps" style={{ scrollMarginTop: "2rem" }}>
          <h3>
            {guide.name} — {message(locale, "m0537")}
          </h3>
          <p role="status">{message(locale, "m0538")}</p>
          <p>
            <Link
              href={
                guide.id === "nowpayments"
                  ? `/${locale}/payments/connection`
                  : `/${locale}/payments/setup/${guide.id}?environment=test`
              }
            >
              {message(locale, "m0539")}
            </Link>
          </p>
          <ol>
            <li>
              <h4>{message(locale, "m0540")}</h4>
              <p>{guide.account[locale]}</p>
              <a
                href={guide.dashboard}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
              >
                {message(locale, "providerDashboard", { name: guide.name })}
              </a>
              <p>{message(locale, "m0541")}</p>
            </li>
            <li>
              <h4>{message(locale, "m0542")}</h4>
              <p>{guide.credentials[locale]}</p>
              <p>{message(locale, "m0543")}</p>
            </li>
            <li>
              <h4>{message(locale, "m0544")}</h4>
              <p>{guide.methods[locale]}</p>
              <p>{message(locale, "m0545")}</p>
            </li>
            <li>
              <h4>{message(locale, "m0546")}</h4>
              <p>{guide.testing[locale]}</p>
              <p>{message(locale, "m0547")}</p>
              <a
                href={guide.documentation}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
              >
                {message(locale, "m0548")}
              </a>
            </li>
            <li>
              <h4>{message(locale, "m0549")}</h4>
              <p>{message(locale, "m0550")}</p>
              <button
                type="button"
                disabled
                aria-describedby="activation-unavailable"
              >
                {message(locale, "m0551")}
              </button>
              <p id="activation-unavailable">{message(locale, "m0552")}</p>
            </li>
          </ol>
          <Link href={`/${locale}/payments#gateway-heading`}>
            {message(locale, "m0553")}
          </Link>
        </div>
      ) : (
        <p>{message(locale, "m0554")}</p>
      )}
    </section>
  );
}
