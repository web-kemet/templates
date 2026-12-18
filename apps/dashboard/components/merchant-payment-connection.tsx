"use client";
import { message } from "@bubbles/locale/merchant-messages";
import { useActionState } from "react";
import { saveConnectionDraftAction } from "../lib/payment-connection-actions";
export function MerchantPaymentConnection({
  revision,
  locale,
  connectionState,
  probeAvailable,
}: {
  revision: number;
  locale: string;
  connectionState: string;
  probeAvailable: boolean;
}) {
  const ar = locale === "ar";
  const [state, action, pending] = useActionState(saveConnectionDraftAction, {
    revision,
    attempt: 0,
  });
  return (
    <section className="m-panel">
      <h2>{message(locale, "m0305")}</h2>
      <p>{message(locale, "m0306")}</p>
      <form key={state.attempt} action={action} aria-busy={pending}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="revision" value={state.revision} />
        <label>
          {message(locale, "m0307")}
          <input
            type="password"
            name="api_key"
            autoComplete="off"
            required
            minLength={16}
            maxLength={256}
            dir="ltr"
          />
        </label>
        <label>
          {message(locale, "m0308")}
          <input
            type="password"
            name="ipn_secret"
            autoComplete="off"
            required
            minLength={32}
            maxLength={512}
            dir="ltr"
          />
        </label>
        <label>
          {message(locale, "m0309")}
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            maxLength={128}
            dir="ltr"
          />
        </label>
        <label>
          {message(locale, "m0310")}
          <input
            type="password"
            name="mfa_code"
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6,8}"
            maxLength={8}
            dir="ltr"
          />
        </label>
        <button className="m-button" type="submit" disabled={pending}>
          {pending ? message(locale, "m0027") : message(locale, "m0311")}
        </button>
        <hr />
        <p>{message(locale, "m0312")}</p>
        <button
          className="m-button"
          type="submit"
          name="operation"
          value="check"
          formNoValidate
          disabled={
            !probeAvailable ||
            pending ||
            (state.connectionState ?? connectionState) !== "configured"
          }
        >
          {message(locale, "m0313")}
        </button>
        <hr />
        <p>{message(locale, "m0314")}</p>
        <label>
          <input type="checkbox" name="confirm_disable" value="yes" />
          {message(locale, "m0315")}
        </label>
        <button
          className="m-button"
          type="submit"
          name="operation"
          value="disable"
          formNoValidate
          disabled={
            pending ||
            (state.connectionState ?? connectionState) !== "configured"
          }
        >
          {message(locale, "m0316")}
        </button>
      </form>
      {state.notice === "saved" && (
        <p role="status">{message(locale, "m0317")}</p>
      )}
      {state.notice === "checked" && (
        <p role="status">
          {state.apiKeyCheck === "merchant_read_confirmed"
            ? message(locale, "m0318")
            : message(locale, "m0319")}
        </p>
      )}
      {state.notice === "disabled" && (
        <p role="status">{message(locale, "m0320")}</p>
      )}
      {state.notice === "error" && (
        <p role="alert">{message(locale, "m0321")}</p>
      )}
      <p>{message(locale, "m0322")}</p>
    </section>
  );
}
