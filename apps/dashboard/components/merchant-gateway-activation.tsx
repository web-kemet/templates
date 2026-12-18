"use client";
import { message } from "@bubbles/locale/merchant-messages";
import { useActionState } from "react";
import { merchantSelectionAction } from "../lib/merchant-selection-actions";
export function MerchantGatewayActivation({
  locale,
  gateway,
  draftRevision,
  revision,
  selected,
  verification,
}: {
  locale: "en" | "ar" | "tr";
  gateway: string;
  draftRevision: number;
  revision: number;
  selected: string | null;
  verification: string;
}) {
  const ar = locale === "ar",
    [state, action, pending] = useActionState(merchantSelectionAction, {
      revision,
      attempt: 0,
    });
  return (
    <section className="m-panel">
      <h2>{message(locale, "m0185")}</h2>
      <p>
        {message(locale, "m0186")}{" "}
        <strong>{selected || message(locale, "m0187")}</strong>
      </p>
      <p>
        {message(locale, "m0188")} {verification}
      </p>
      <p>{message(locale, "m0189")}</p>
      <p>{message(locale, "m0190")}</p>
      {state.notice && (
        <p role={state.notice === "error" ? "alert" : "status"}>
          {state.notice === "error"
            ? message(locale, "m0191")
            : state.notice === "verified"
              ? message(locale, "m0192")
              : state.notice === "enabled"
                ? message(locale, "m0193")
                : message(locale, "m0194")}
        </p>
      )}
      <form key={state.attempt} action={action}>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="gateway" value={gateway} />
        <input type="hidden" name="draft_revision" value={draftRevision} />
        <input type="hidden" name="revision" value={state.revision} />
        <label>
          {message(locale, "m0195")}
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </label>
        <label>
          {message(locale, "m0196")}
          <input
            name="mfa_code"
            type="password"
            autoComplete="one-time-code"
            pattern="[0-9]{6,8}"
            maxLength={8}
          />
        </label>
        <label>
          <input type="checkbox" name="confirm_checkout" value="yes" />
          {message(locale, "m0197")}
        </label>
        <button
          name="operation"
          value="verify"
          disabled={pending || draftRevision < 1}
        >
          {message(locale, "m0198")}
        </button>
        <button
          name="operation"
          value="enable"
          disabled={pending || draftRevision < 1}
        >
          {message(locale, "m0199")}
        </button>
        <button name="operation" value="disable" disabled={pending}>
          {message(locale, "m0200")}
        </button>
      </form>
    </section>
  );
}
