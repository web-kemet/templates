import { cookies } from "next/headers";
import {
  boundedAuthBytes,
  CustomerAuthBodyError,
  customerAuthHeaders,
  customerAuthJson,
  customerAuthOrigin,
  customerRecoveryPayload,
} from "../../../lib/customer-auth-http";
export async function POST(req: Request) {
  const headers = customerAuthHeaders;
  try {
    const origin = process.env.CUSTOMER_STOREFRONT_ORIGIN,
      bridge = process.env.CUSTOMER_AUTH_BRIDGE_SECRET;
    if (
      process.env.CUSTOMER_AUTH_EMAIL_ENABLED !== "true" ||
      !origin ||
      !bridge
    )
      return Response.json({ code: "unavailable" }, { status: 503, headers });
    if (!customerAuthOrigin(req, origin))
      return Response.json({ code: "forbidden" }, { status: 403, headers });
    if (!customerAuthJson(req))
      return Response.json(
        { code: "invalid_request" },
        { status: 415, headers },
      );
    const body = customerRecoveryPayload(
      JSON.parse((await boundedAuthBytes(req, 6000)).toString("utf8")),
    );
    // Never accept arbitrary backend paths or caller-supplied admin/bearer credentials.
    const token =
      body.operation === "reset-confirm"
        ? String(body.token || "")
        : body.operation === "verify-request"
          ? (await cookies()).get("bubbles-customer")?.value
          : undefined;
    if (body.operation === "verify-request" && !token)
      return Response.json(
        { code: "sign_in_required" },
        { status: 401, headers },
      );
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
    await result.body?.cancel();
    if (result.ok && body.operation === "reset-confirm")
      (await cookies()).delete("bubbles-customer");
    return Response.json(
      result.ok
        ? { success: true }
        : { code: "invalid_expired_or_unavailable" },
      {
        status: result.ok
          ? String(body.operation).endsWith("request")
            ? 202
            : 200
          : [400, 401, 409, 429].includes(result.status)
            ? result.status
            : 503,
        headers,
      },
    );
  } catch (error) {
    return Response.json(
      { code: "unavailable" },
      {
        status: error instanceof CustomerAuthBodyError ? error.status : 400,
        headers,
      },
    );
  }
}

export async function GET() {
  const headers = customerAuthHeaders;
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
    if (!res.ok || !customerAuthJson(res)) {
      await res.body?.cancel();
      throw Error();
    }
    const data = JSON.parse(
      (await boundedAuthBytes(res, 16384)).toString("utf8"),
    );
    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data) ||
      typeof data.email_verified !== "boolean"
    )
      throw Error();
    return Response.json(
      { email_verified: data.email_verified === true },
      { headers },
    );
  } catch {
    return Response.json({ code: "unavailable" }, { status: 503, headers });
  }
}
