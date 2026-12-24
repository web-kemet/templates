import type { MedusaContainer } from "@medusajs/framework/types";
import { sendConfidentialNotification } from "../send-rendered-email";
import { merchantEmailConfiguration } from "./configuration";
export type MerchantMailKind = "reset" | "verify";
export function merchantMail(
  kind: MerchantMailKind,
  token: string,
  locale: string,
  origin: string,
  pathPrefix = "",
) {
  if (!token || token.length > 4096) throw Error("Invalid mail token");
  if (!["ar", "en", "tr"].includes(locale))
    throw Error("Invalid merchant mail locale");
  const ar = locale === "ar";
  const subject =
    locale === "tr"
      ? kind === "reset"
        ? "Parolanızı sıfırlayın"
        : "E-posta adresinizi doğrulayın"
      : kind === "reset"
        ? ar
          ? "إعادة تعيين كلمة المرور"
          : "Reset your password"
        : ar
          ? "تأكيد البريد الإلكتروني"
          : "Verify your email address";
  // Fragment is not sent in HTTP request URLs/access logs. The page removes it before submitting.
  const link = `${origin}/${locale}/${pathPrefix}${kind === "reset" ? "reset-password" : "verify-email"}#token=${encodeURIComponent(token)}`;
  const explanation =
    locale === "tr"
      ? "Bu bağlantı tek kullanımlıktır ve 15 dakika içinde sona erer. Bu isteği siz yapmadıysanız e-postayı yok sayın. Bağlantıyı kimseyle paylaşmayın."
      : ar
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
    htmlContent: `<!doctype html><html lang="${locale}" dir="${ar ? "rtl" : "ltr"}"><body style="font-family:Arial,sans-serif;color:#123C42;background:#FCFDFD;padding:24px"><h1>${subject}</h1><p>${explanation}</p><p><a href="${escape(link)}">${subject}</a></p></body></html>`,
  };
}
export async function sendMerchantMail(
  to: string,
  kind: MerchantMailKind,
  token: string,
  locale: string,
  scope?: MedusaContainer,
) {
  const config = merchantEmailConfiguration();
  const message = merchantMail(kind, token, locale, config.origin);
  try {
    await sendConfidentialNotification(to, message, scope);
  } catch {
    throw Error("Merchant email delivery unavailable");
  }
}
