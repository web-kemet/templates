import { cookies } from "next/headers";
export async function POST(req: Request) {
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
  };
  try {
    const origin = process.env.CUSTOMER_STOREFRONT_ORIGIN,
      bridge = process.env.CUSTOMER_AUTH_BRIDGE_SECRET;
    if (
      process.env.CUSTOMER_AUTH_EMAIL_ENABLED !== "true" ||
      !origin ||
      !bridge ||
      req.headers.get("origin") !== origin
    )
      return Response.json({ code: "unavailable" }, { status: 503, headers });
    const reader = req.body?.getReader();
    if (!reader) throw Error();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 6000) {
        await reader.cancel();
        throw Error();
      }
      chunks.push(value);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (
      ![
        "reset-request",
        "reset-confirm",
        "verify-request",
        "verify-confirm",
      ].includes(body.operation)
    )
      throw Error();
    // Never accept arbitrary backend paths or caller-supplied admin/bearer credentials.
    const token =
      body.operation === "reset-confirm"
        ? String(body.token || "")
        : body.operation === "verify-request"
          ? (await cookies()).get("bubbles-customer")?.value
          : undefined;
    if (body.operation === "reset-confirm") delete body.token;
    if (token && (token.length > 4096 || /[\r\n]/.test(token))) throw Error();
    const result = await fetch(
      `${process.env.MEDUSA_BACKEND_URL}/integrations/customer-auth`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-customer-auth-bridge": bridge,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      },
    );
    if (result.ok && body.operation === "reset-confirm")
      (await cookies()).delete("bubbles-customer");
    return Response.json(
      result.ok
        ? { success: true }
        : { code: "invalid_expired_or_unavailable" },
      { status: result.status, headers },
    );
  } catch {
    return Response.json({ code: "unavailable" }, { status: 400, headers });
  }
}

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const token = (await cookies()).get("bubbles-customer")?.value;
    if (!token || process.env.CUSTOMER_AUTH_EMAIL_ENABLED !== "true")
      return Response.json({ code: "unavailable" }, { status: 401, headers });
    const key = process.env.MEDUSA_PUBLISHABLE_KEY;
    if (!key) throw Error();
    const res = await fetch(
      `${process.env.MEDUSA_BACKEND_URL}/store/customer-security`,
      {
        headers: {
          authorization: `Bearer ${token}`,
          "x-publishable-api-key": key,
        },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!res.ok) throw Error();
    const data = await res.json();
    return Response.json(
      { email_verified: data.email_verified === true },
      { headers },
    );
  } catch {
    return Response.json({ code: "unavailable" }, { status: 503, headers });
  }
}
