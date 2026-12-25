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
  if (req.nextUrl.searchParams.size)
    return new Response("Invalid export options", { status: 400, headers });
  const token = (await cookies()).get("bubbles-merchant")?.value;
  if (!token)
    return new Response("Sign in before downloading the catalog.", {
      status: 401,
      headers,
    });
  try {
    const response = await fetch(
      `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}/admin/product-catalog-export`,
      {
        headers: { authorization: `Bearer ${token}` },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      },
    );
    if (!response.ok) {
      await response.body?.cancel();
      const status = [401, 403, 422].includes(response.status)
        ? response.status
        : 502;
      return new Response(
        status === 422
          ? "Catalog report unavailable or too large (50 products / 200 variants / 4 MiB). No partial file was downloaded."
          : "Catalog download unavailable. Sign in again or contact your store operator.",
        { status, headers },
      );
    }
    if (!merchantFileType(response, "csv")) {
      await response.body?.cancel();
      throw Error("Unexpected file");
    }
    const reader = response.body?.getReader();
    if (!reader) throw Error("Empty response");
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if ((size += value.length) > 4 * 1024 * 1024) throw Error("Too large");
        chunks.push(value);
      }
    } finally {
      await reader.cancel();
    }
    return new Response(Buffer.concat(chunks), {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="product-catalog-report-v1.csv"',
      },
    });
  } catch {
    return new Response(
      "Catalog download temporarily unavailable. Please retry later.",
      { status: 503, headers },
    );
  }
}
