"use client";
import { message } from "@bubbles/locale/merchant-messages";
import { useEffect, useState } from "react";
type Mode =
  | "reset-request"
  | "reset-confirm"
  | "verification-request"
  | "verification-confirm";
export function MerchantRecovery({
  locale,
  mode,
  enabled = true,
}: {
  locale: string;
  mode: Mode;
  enabled?: boolean;
}) {
  const ar = locale === "ar";
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"idle" | "success" | "error">("idle");
  useEffect(() => {
    if (!window.location.hash) return;
    const value = new URLSearchParams(window.location.hash.slice(1)).get(
      "token",
    );
    if (value && value.length <= 4096) setToken(value);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const confirming = mode.endsWith("confirm");
  const label =
    mode === "reset-request"
      ? message(locale, "m0370")
      : mode === "reset-confirm"
        ? message(locale, "m0371")
        : mode === "verification-request"
          ? message(locale, "m0372")
          : message(locale, "m0373");
  if (!enabled) return <p role="status">{message(locale, "m0374")}</p>;
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const element = event.currentTarget;
        const form = new FormData(element);
        const body: Record<string, string> = {};
        if (mode.endsWith("request")) body.locale = locale;
        if (mode === "reset-request")
          body.email = String(form.get("email") || "");
        if (confirming) body.token = token;
        if (mode === "reset-confirm") {
          const password = String(form.get("password") || "");
          if (password !== form.get("confirmPassword")) {
            setState("error");
            return;
          }
          body.password = password;
        }
        setBusy(true);
        setState("idle");
        try {
          const response = await fetch(`/api/merchant/security/${mode}`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
            cache: "no-store",
            credentials: "same-origin",
          });
          if (!response.ok) throw Error();
          setState("success");
          if (confirming) {
            setToken("");
            element.reset();
          }
        } catch {
          setState("error");
        } finally {
          setBusy(false);
        }
      }}
    >
      {mode === "reset-request" && (
        <label>
          {message(locale, "m0375")}
          <input
            name="email"
            type="email"
            autoComplete="username"
            required
            maxLength={254}
            dir="ltr"
          />
        </label>
      )}
      {mode === "reset-confirm" && (
        <>
          <p>{message(locale, "m0376")}</p>
          <label>
            {message(locale, "m0377")}
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={16}
              maxLength={128}
              dir="ltr"
            />
          </label>
          <label>
            {message(locale, "m0378")}
            <input
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={16}
              maxLength={128}
              dir="ltr"
            />
          </label>
        </>
      )}
      {confirming && !token && state !== "success" && (
        <p role="status">{message(locale, "m0379")}</p>
      )}
      {state !== "success" && (
        <button
          className="m-button"
          type="submit"
          disabled={busy || (confirming && !token)}
        >
          {busy ? message(locale, "m0380") : label}
        </button>
      )}
      {state === "success" && (
        <p role="status">
          {mode === "reset-request"
            ? message(locale, "m0381")
            : mode === "verification-request"
              ? message(locale, "m0382")
              : mode === "reset-confirm"
                ? message(locale, "m0383")
                : message(locale, "m0384")}
        </p>
      )}
      {state === "error" && <p role="alert">{message(locale, "m0385")}</p>}
    </form>
  );
}
