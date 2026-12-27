import { merchantEmail } from "../email-address";
import type { EmailProvider } from "../email-provider-configuration";
/** Read-only sender evidence. Does not send mail or claim delivery/send permission. */
export async function probeCustomerEmailSender(
  config: { provider: EmailProvider; key: string; from: string },
  transport: typeof fetch = fetch,
) {
  const brevo = config.provider === "brevo";
  if (!brevo && config.provider !== "sendgrid")
    throw Error("Email check unavailable");
  if (
    !config.key ||
    config.key.length > 512 ||
    /[\x00-\x20\x7f]/.test(config.key)
  )
    throw Error("Email check unavailable");
  const sender = merchantEmail(config.from);
  const response = await transport(
    brevo
      ? "https://api.brevo.com/v3/senders"
      : "https://api.sendgrid.com/v3/verified_senders",
    {
      method: "GET",
      headers: brevo
        ? { "api-key": config.key, accept: "application/json" }
        : { authorization: `Bearer ${config.key}`, accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    },
  );
  try {
    if (
      response.status !== 200 ||
      !response.headers.get("content-type")?.includes("application/json")
    )
      throw Error();
    const reader = response.body?.getReader();
    if (!reader) throw Error();
    let size = 0;
    const chunks: Uint8Array[] = [];
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 65536) throw Error();
        chunks.push(value);
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const rows = brevo ? body.senders : body.results;
    if (
      !Array.isArray(rows) ||
      rows.length > 1000 ||
      !rows.some(
        (row) =>
          row &&
          (brevo ? row.active === true : row.verified === true) &&
          typeof (brevo ? row.email : row.from_email) === "string" &&
          (brevo ? row.email : row.from_email).toLowerCase() ===
            sender.toLowerCase(),
      )
    )
      throw Error();
  } catch {
    throw Error("Email check unavailable");
  } finally {
    await response.body?.cancel().catch(() => undefined);
  }
}
