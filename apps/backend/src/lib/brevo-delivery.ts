import { merchantEmail } from "./merchant-email/configuration";
export type BrevoMessage = {
  subject: string;
  textContent: string;
  htmlContent: string;
};
/** Shared fixed-origin Brevo API transport. No SDK/framework, app-added trackers, retries or provider-body logs. */
export async function sendBrevoMessage(
  config: { key: string; from: string },
  to: string,
  message: BrevoMessage,
  transport: typeof fetch = fetch,
): Promise<void> {
  if (!config.key || config.key.length > 4096 || /[\r\n]/.test(config.key))
    throw Error("Email delivery unavailable");
  const payload = {
    sender: { email: merchantEmail(config.from) },
    to: [{ email: merchantEmail(to) }],
    ...message,
  };
  try {
    const response = await transport("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": config.key,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    const accepted = response.status === 201;
    // API acceptance is not inbox delivery; never expose the response body or headers.
    await response.body?.cancel().catch(() => undefined);
    if (!accepted) throw Error("Email delivery unavailable");
  } catch {
    throw Error("Email delivery unavailable");
  }
}
