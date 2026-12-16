import { merchantEmail, merchantEmailConfiguration } from "./configuration";
export type MerchantMailKind = "reset" | "verify";
export function merchantMail(
  kind: MerchantMailKind,
  token: string,
  locale: string,
  origin: string,
) {
  if (!token || token.length > 4096) throw Error("Invalid mail token");
  const ar = locale === "ar";
  const subject =
    kind === "reset"
      ? ar
        ? "إعادة تعيين كلمة المرور"
        : "Reset your password"
      : ar
        ? "تأكيد البريد الإلكتروني"
        : "Verify your email address";
  // Fragment is not sent in HTTP request URLs/access logs. The page removes it before submitting.
  const link = `${origin}/${ar ? "ar" : "en"}/${kind === "reset" ? "reset-password" : "verify-email"}#token=${encodeURIComponent(token)}`;
  const explanation = ar
    ? "هذا الرابط للاستخدام مرة واحدة وتنتهي صلاحيته خلال ١٥ دقيقة. إذا لم تطلبه، فتجاهل هذه الرسالة. لا تشارك الرابط مع أحد."
    : "This link is single-use and expires within 15 minutes. If you did not request it, ignore this email. Do not share the link.";
  const escape = (s: string) =>
    s.replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c]!,
    );
  return {
    subject,
    textContent: `${subject}\n\n${explanation}\n\n${link}`,
    htmlContent: `<!doctype html><html lang="${ar ? "ar" : "en"}" dir="${ar ? "rtl" : "ltr"}"><body style="font-family:Arial,sans-serif;color:#123C42;background:#FCFDFD;padding:24px"><h1>${subject}</h1><p>${explanation}</p><p><a href="${escape(link)}">${subject}</a></p></body></html>`,
  };
}
export async function sendMerchantMail(
  to: string,
  kind: MerchantMailKind,
  token: string,
  locale: string,
  transport: typeof fetch = fetch,
) {
  const config = merchantEmailConfiguration();
  const message = merchantMail(kind, token, locale, config.origin);
  const response = await transport("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": config.key,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: { email: config.from },
      to: [{ email: merchantEmail(to) }],
      ...message,
    }),
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  }).catch(() => {
    throw Error("Merchant email delivery unavailable");
  });
  // Never propagate provider body, headers, recipient or credential into logs/errors.
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw Error("Merchant email delivery unavailable");
  }
  // API acceptance is not inbox delivery. This transport does not retry; broker redelivery may repeat mail.
  await response.body?.cancel();
}
