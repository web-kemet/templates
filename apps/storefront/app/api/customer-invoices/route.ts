import type { NextRequest } from "next/server";
import { customerToken } from "../../../lib/customer";
const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Robots-Tag": "noindex, nofollow",
};
export async function GET(req: NextRequest) {
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return new Response("Unavailable", {
      status: 403,
      headers: privateHeaders,
    });
  const q = req.nextUrl.searchParams,
    id = q.get("invoice"),
    format = q.get("format"),
    order = q.get("order");
  if (
    q.size !== 3 ||
    !/^order_[A-Za-z0-9]{1,100}$/.test(order ?? "") ||
    !/^spi_[a-f0-9]{64}$/.test(id ?? "") ||
    !["xml", "html"].includes(format ?? "")
  )
    return new Response("Unavailable", {
      status: 400,
      headers: privateHeaders,
    });
  const token = await customerToken();
  if (!token)
    return new Response("Sign in required", {
      status: 401,
      headers: privateHeaders,
    });
  try {
    const path = `/store/customer-orders/${order}/invoices/${id}?format=${format}`;
    const r = await fetch(
      `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}${path}`,
      {
        headers: {
          authorization: `Bearer ${token}`,
          "x-publishable-api-key": process.env.MEDUSA_PUBLISHABLE_KEY ?? "",
        },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!r.ok) {
      await r.body?.cancel();
      return new Response("Issued invoice unavailable", {
        status: [401, 403, 404].includes(r.status) ? r.status : 503,
        headers: privateHeaders,
      });
    }
    const mime = format === "html" ? "text/html" : "application/xml";
    if (r.headers.get("content-type")?.split(";")[0] !== mime || !r.body) {
      await r.body?.cancel();
      throw Error();
    }
    const reader = r.body.getReader(),
      chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const p = await reader.read();
        if (p.done) break;
        if ((size += p.value.length) > 3 * 1024 * 1024) throw Error();
        chunks.push(p.value);
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    return new Response(Buffer.concat(chunks), {
      headers: {
        ...privateHeaders,
        "Content-Type": mime + "; charset=utf-8",
        "Content-Disposition": `attachment; filename="tax-document.${format}"`,
        "Content-Security-Policy":
          "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch {
    return new Response("Download unavailable. Reload or contact the store.", {
      status: 503,
      headers: privateHeaders,
    });
  }
}
