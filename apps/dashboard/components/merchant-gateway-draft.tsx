"use client";
import { message } from "@bubbles/locale/merchant-messages";
import { useActionState } from "react";
import { saveGatewayDraftAction } from "../lib/gateway-draft-actions";
const fields = {
  stripe: ["secret_key", "publishable_key", "webhook_secret"],
  iyzico: ["api_key", "secret_key"],
  moyasar: ["secret_key", "publishable_key", "webhook_secret"],
} as const;
export function MerchantGatewayDraft({
  gateway,
  environment,
  revision,
  connectionState,
  locale,
}: {
  gateway: keyof typeof fields;
  environment: "test" | "live";
  revision: number;
  connectionState: "configured" | "disabled";
  locale: "en" | "ar" | "tr";
}) {
  const ar = locale === "ar";
  const [state, action, pending] = useActionState(saveGatewayDraftAction, {
    revision,
    attempt: 0,
    state: connectionState,
  });
  const labels = {
    api_key: message(locale, "m0201"),
    secret_key: message(locale, "m0202"),
    publishable_key: message(locale, "m0203"),
    webhook_secret: message(locale, "m0204"),
  };
  return (
    <section className="m-panel">
      <h2>{message(locale, "m0205")}</h2>
      <p>{message(locale, "m0206")}</p>
      <p>
        {message(locale, "m0207")}{" "}
        <strong>
          {environment === "test"
            ? message(locale, "m0208")
            : message(locale, "m0209")}
        </strong>
      </p>
      <p role="status">
        {message(locale, "m0210")}{" "}
        {state.state === "configured"
          ? message(locale, "m0211")
          : message(locale, "m0212")}
      </p>
      {state.notice && (
        <p role={state.notice === "error" ? "alert" : "status"}>
          {state.notice === "saved"
            ? message(locale, "m0213")
            : state.notice === "disabled"
              ? message(locale, "m0214")
              : message(locale, "m0215")}
        </p>
      )}
      <form key={state.attempt} action={action} aria-busy={pending}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="gateway" value={gateway} />
        <input type="hidden" name="environment" value={environment} />
        <input type="hidden" name="revision" value={state.revision} />
        {fields[gateway].map((field) => (
          <label key={field}>
            {labels[field]}
            <input
              type="password"
              name={field}
              autoComplete="off"
              minLength={8}
              maxLength={512}
              dir="ltr"
            />
          </label>
        ))}
        <p>{message(locale, "m0216")}</p>
        <label>
          {message(locale, "m0217")}
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </label>
        <label>
          {message(locale, "m0218")}
          <input
            type="password"
            name="mfa_code"
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6,8}"
            maxLength={8}
          />
        </label>
        {environment === "live" && (
          <label>
            <input type="checkbox" name="confirm_live" value="yes" required />
            {message(locale, "m0219")}
          </label>
        )}
        <button type="submit" name="operation" value="save" disabled={pending}>
          {message(locale, "m0220")}
        </button>
        <hr />
        <label>
          <input type="checkbox" name="confirm_disable" value="yes" />
          {message(locale, "m0221")}
        </label>
        <button
          type="submit"
          name="operation"
          value="disable"
          disabled={pending || state.state !== "configured"}
        >
          {message(locale, "m0222")}
        </button>
      </form>
    </section>
  );
}
