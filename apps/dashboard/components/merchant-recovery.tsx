"use client";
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
      ? ar
        ? "إرسال رابط الاستعادة"
        : "Send reset link"
      : mode === "reset-confirm"
        ? ar
          ? "تعيين كلمة المرور"
          : "Set new password"
        : mode === "verification-request"
          ? ar
            ? "إرسال رابط التأكيد"
            : "Send verification link"
          : ar
            ? "تأكيد البريد الإلكتروني"
            : "Verify email address";
  if (!enabled)
    return (
      <p role="status">
        {ar
          ? "إرسال البريد غير مفعّل بعد. تواصل مع مسؤول النظام."
          : "Email delivery is not configured yet. Contact your administrator."}
      </p>
    );
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const element = event.currentTarget;
        const form = new FormData(element);
        const body: Record<string, string> = {};
        if (mode.endsWith("request")) body.locale = ar ? "ar" : "en";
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
          {ar ? "البريد الإلكتروني لحساب الموظف" : "Staff account email"}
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
          <p>
            {ar
              ? "استخدم كلمة مرور فريدة من ١٦ إلى ١٢٨ حرفًا."
              : "Use a unique password of 16–128 characters."}
          </p>
          <label>
            {ar ? "كلمة المرور الجديدة" : "New password"}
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
            {ar ? "تأكيد كلمة المرور" : "Confirm password"}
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
        <p role="status">
          {ar
            ? "افتح الرابط من أحدث رسالة. إذا انتهت صلاحيته، فاطلب رابطًا جديدًا."
            : "Open the link from your latest email. If it has expired, request a new link."}
        </p>
      )}
      {state !== "success" && (
        <button
          className="m-button"
          type="submit"
          disabled={busy || (confirming && !token)}
        >
          {busy ? (ar ? "جارٍ المعالجة…" : "Working…") : label}
        </button>
      )}
      {state === "success" && (
        <p role="status">
          {mode === "reset-request"
            ? ar
              ? "إذا كان الحساب مؤهلاً، فستصلك رسالة. تحقّق من البريد غير المرغوب فيه وانتظر دقيقة قبل إعادة المحاولة."
              : "If the account is eligible, an email will arrive. Check spam and wait a minute before trying again."
            : mode === "verification-request"
              ? ar
                ? "تم قبول الطلب. تحقّق من بريدك، ما لم يكن مؤكداً بالفعل."
                : "Request accepted. Check your email, unless it is already verified."
              : mode === "reset-confirm"
                ? ar
                  ? "تم تغيير كلمة المرور. سجّل الدخول من جديد."
                  : "Password changed. Sign in again."
                : ar
                  ? "تم تأكيد البريد الإلكتروني. ارجع إلى إعدادات الأمان لتحديث الحالة."
                  : "Email verified. Return to security settings to refresh the status."}
        </p>
      )}
      {state === "error" && (
        <p role="alert">
          {ar
            ? "تعذّرت العملية. تحقّق من تطابق كلمتي المرور، أو اطلب رابطًا جديدًا، أو حاول لاحقًا."
            : "Could not complete the request. Check matching passwords, request a new link, or try again later."}
        </p>
      )}
    </form>
  );
}
