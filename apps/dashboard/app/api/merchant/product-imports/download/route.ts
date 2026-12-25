import {
  merchantPrivateHeaders,
  merchantFileType,
} from "../../../../../lib/merchant-http";
import { NextRequest } from "next/server";
import { cookies } from "next/headers";
const headers = merchantPrivateHeaders;
export async function GET(req: NextRequest) {
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return new Response("Unavailable", { status: 403, headers });
  const q = req.nextUrl.searchParams,
    requested = q.get("template"),
    turkish = requested === "tr-csv" || requested === "tr-xlsx",
    format = turkish ? requested!.slice(3) : requested,
    id = q.get("id"),
    reference = q.get("reference") === "1";
  if (
    q.size !== 1 ||
    !(
      reference ||
      format === "csv" ||
      format === "xlsx" ||
      (!format && id && /^imp_[a-f0-9]{32}$/.test(id))
    )
  )
    return new Response("Unavailable", { status: 400, headers });
  const token = (await cookies()).get("bubbles-merchant")?.value;
  if (!token) return new Response("Unavailable", { status: 401, headers });
  try {
    const path = reference
      ? "reference"
      : format
        ? `template?format=${format}${turkish ? "&language=tr" : ""}`
        : `${id}/results`;
    const response = await fetch(
      `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}/admin/product-imports/${path}`,
      {
        headers: { authorization: `Bearer ${token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
        redirect: "error",
      },
    );
    if (!response.ok) {
      await response.body?.cancel();
      const status = [401, 403, 404].includes(response.status)
        ? response.status
        : 502;
      const explanation =
        status === 401
          ? "Your session expired. Sign in to the merchant dashboard again, then retry the download."
          : status === 403
            ? "This account cannot download this file. Contact your store operator."
            : status === 404
              ? "This download is unavailable in the running release. Contact your store operator."
              : "The store could not generate the download. Retry later or contact your store operator.";
      return new Response(explanation, { status, headers });
    }
    if (!merchantFileType(response, format === "xlsx" ? "xlsx" : "csv")) {
      await response.body?.cancel();
      throw Error("Unexpected file");
    }
    // Small bounded authenticated downloads only, not an arbitrary backend proxy.
    const reader = response.body?.getReader();
    if (!reader) throw Error("Empty");
    let size = 0;
    const chunks: Uint8Array[] = [];
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 1024 * 1024) throw Error("Too large");
        chunks.push(value);
      }
    } finally {
      await reader.cancel();
    }
    const bytes = Buffer.concat(chunks);
    const xlsx = format === "xlsx";
    return new Response(bytes, {
      headers: {
        ...headers,
        "Content-Type": xlsx
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${reference ? "product-import-reference-v1" : format ? (turkish ? "products-tr-v1" : "products-v1") : "product-import-results-v1"}.${xlsx ? "xlsx" : "csv"}"`,
      },
    });
  } catch {
    return new Response(
      "The download service is temporarily unavailable. Retry later or contact your store operator.",
      { status: 503, headers },
    );
  }
}
