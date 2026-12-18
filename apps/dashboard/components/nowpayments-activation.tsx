"use client";
import { message } from "@bubbles/locale/merchant-messages";
import { useActionState } from "react";
import { nowpaymentsActivationAction } from "../lib/nowpayments-activation-actions";
export function NowpaymentsActivation({
  locale,
  revision,
  connectionState,
}: {
  locale: "en" | "ar" | "tr";
  revision: number;
  connectionState: string;
}) {
  const [state, action, pending] = useActionState(nowpaymentsActivationAction, {
    revision,
    attempt: 0,
  });
  return (
    <section className="m-panel">
      <h2>{message(locale, "m0485")}</h2>
      <p>
        {message(locale, "m0486")} <strong>{connectionState}</strong>
      </p>
      <p>{message(locale, "m0487")}</p>
      <p>{message(locale, "m0488")}</p>
      {state.notice && (
        <p role="status">
          {state.notice === "changed"
            ? message(locale, "m0489")
            : message(locale, "m0490")}
        </p>
      )}
      <form key={state.attempt} action={action}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="revision" value={state.revision} />
        <label>
          {message(locale, "m0491")}
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </label>
        <label>
          {message(locale, "m0492")}
          <input
            name="mfa_code"
            type="password"
            autoComplete="one-time-code"
            pattern="[0-9]{6,8}"
            maxLength={8}
          />
        </label>
        <label>
          <input name="confirmation" type="checkbox" required value="yes" />
          {message(locale, "m0493")}
        </label>
        <button
          disabled={pending || connectionState !== "configured"}
          name="operation"
          value="enable"
        >
          {message(locale, "m0494")}
        </button>
        <button
          disabled={pending || connectionState !== "enabled"}
          name="operation"
          value="start_drain"
        >
          {message(locale, "m0495")}
        </button>
        <button
          disabled={pending || connectionState !== "draining"}
          name="operation"
          value="finish_drain"
        >
          {message(locale, "m0496")}
        </button>
      </form>
    </section>
  );
}
