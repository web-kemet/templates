"use client";
import { useEffect, useState } from "react";
export function CustomerRecovery({
  locale,
  mode,
  enabled,
}: {
  locale: "en" | "ar";
  mode: "reset-request" | "reset-confirm" | "verify-request" | "verify-confirm";
  enabled: boolean;
}) {
  const ar = locale === "ar",
    [token, setToken] = useState(""),
    [state, setState] = useState("idle"),
    [verified, setVerified] = useState(false);
  useEffect(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get(
      "token",
    );
    if (value && value.length <= 4096) setToken(value);
    if (window.location.hash)
      window.history.replaceState(null, "", window.location.pathname);
  }, []);
  useEffect(() => {
    if (enabled && mode === "verify-request")
      fetch("/api/customer-auth", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.email_verified) setVerified(true);
        })
        .catch(() => {});
  }, [enabled, mode]);
  const title =
    mode === "reset-request"
      ? ar
        ? "طلب رابط إعادة تعيين كلمة المرور"
        : "Request password reset"
      : mode === "reset-confirm"
        ? ar
          ? "حفظ كلمة المرور الجديدة"
          : "Save new password"
        : mode === "verify-request"
          ? ar
            ? "إرسال رابط تأكيد البريد"
            : "Send verification email"
          : ar
            ? "تأكيد البريد الإلكتروني"
            : "Verify email address";
  if (verified)
    return (
      <p role="status">
        {ar ? "تم تأكيد بريدك الإلكتروني." : "Your email address is verified."}
      </p>
    );
  if (!enabled)
    return (
      <p>
        {ar
          ? "خدمة البريد غير مهيأة بعد."
          : "Email delivery is not configured yet."}
      </p>
    );
  return (
    <form
      className="f-address"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("busy");
        const form = new FormData(e.currentTarget);
        try {
          const res = await fetch("/api/customer-auth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              operation: mode,
              locale,
              ...(mode === "reset-request" ? { email: form.get("email") } : {}),
              ...(mode.endsWith("confirm") ? { token } : {}),
              ...(mode === "reset-confirm"
                ? { password: form.get("password") }
                : {}),
            }),
          });
          setState(res.ok ? "success" : "error");
          if (res.ok) setToken("");
        } catch {
          setState("error");
        }
      }}
    >
      {mode === "reset-request" && (
        <label>
          {ar ? "البريد الإلكتروني" : "Email"}
          <input
            type="email"
            name="email"
            required
            maxLength={254}
            autoComplete="email"
          />
        </label>
      )}
      {mode === "reset-confirm" && (
        <label>
          {ar
            ? "كلمة مرور جديدة (١٢ حرفاً على الأقل)"
            : "New password (at least 12 characters)"}
          <input
            type="password"
            name="password"
            required
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
          />
        </label>
      )}
      <button
        className="f-btn"
        disabled={state === "busy" || (mode.endsWith("confirm") && !token)}
      >
        {title}
      </button>
      <p role="status">
        {state === "success"
          ? mode === "reset-request"
            ? ar
              ? "إذا كان الحساب مؤهلاً فسيصلك رابط. تحقق من البريد غير المرغوب أيضاً."
              : "If the account is eligible, a link will arrive. Also check spam."
            : ar
              ? "اكتملت العملية. سجّل الدخول من جديد بعد إعادة تعيين كلمة المرور."
              : "Completed. Sign in again after resetting your password."
          : state === "error"
            ? ar
              ? "الرابط منتهي أو مستخدم أو الخدمة غير متاحة. اطلب رابطاً جديداً."
              : "The link is expired, used, or the service is unavailable. Request a fresh link."
            : ""}
      </p>
      {mode.endsWith("confirm") && (
        <noscript>
          {ar
            ? "يلزم JavaScript لقراءة رابط الأمان دون وضع الرمز في عنوان الطلب."
            : "JavaScript is required to read the secure link without putting its token in request URLs."}
        </noscript>
      )}
    </form>
  );
}
