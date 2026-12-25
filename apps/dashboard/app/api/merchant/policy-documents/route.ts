import {
  merchantPrivateHeaders,
  merchantBrowserOrigin,
} from "../../../../lib/merchant-http";
import { NextRequest } from "next/server";
import { cookies } from "next/headers";
const headers = merchantPrivateHeaders;
export async function POST(req: NextRequest) {
  const token = (await cookies()).get("bubbles-merchant")?.value;
  if (!token)
    return Response.json({ code: "session_expired" }, { status: 401, headers });
  // Cookie authentication alone is not an origin check; do not trust Fetch Metadata alone.
  if (!merchantBrowserOrigin(req, process.env.MERCHANT_DASHBOARD_ORIGIN))
    return Response.json({ code: "forbidden" }, { status: 403, headers });
  if (
    req.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !==
    "application/octet-stream"
  )
    return Response.json(
      { code: "invalid_document" },
      { status: 400, headers },
    );
  const format = req.nextUrl.searchParams.get("format");
  if (
    req.nextUrl.searchParams.size !== 1 ||
    !["txt", "pdf", "docx"].includes(format || "")
  )
    return Response.json(
      { code: "invalid_document" },
      { status: 400, headers },
    );
  const reader = req.body?.getReader();
  if (!reader)
    return Response.json(
      { code: "invalid_document" },
      { status: 400, headers },
    );
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((size += value.length) > 2 * 1024 * 1024)
        return Response.json({ code: "file_limits" }, { status: 413, headers });
      chunks.push(value);
    }
  } catch {
    return Response.json(
      { code: "invalid_document" },
      { status: 400, headers },
    );
  } finally {
    await reader.cancel().catch(() => {});
  }
  if (!size)
    return Response.json({ code: "file_limits" }, { status: 400, headers });
  try {
    const response = await fetch(
      `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}/admin/policy-documents/extract`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          format,
          content: Buffer.concat(chunks).toString("base64"),
        }),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );
    if (
      !response.headers
        .get("content-type")
        ?.toLowerCase()
        .startsWith("application/json")
    ) {
      await response.body?.cancel();
      throw Error();
    }
    const bodyReader = response.body?.getReader();
    if (!bodyReader) throw Error();
    let resultSize = 0;
    const resultChunks: Uint8Array[] = [];
    try {
      while (true) {
        const { done, value } = await bodyReader.read();
        if (done) break;
        if ((resultSize += value.length) > 128 * 1024) throw Error();
        resultChunks.push(value);
      }
    } finally {
      await bodyReader.cancel();
    }
    const data = JSON.parse(Buffer.concat(resultChunks).toString("utf8"));
    if (!response.ok) {
      const code = [
        "busy",
        "file_limits",
        "text_limits",
        "page_limits",
        "no_text",
        "protected_pdf",
        "parse_timeout",
        "invalid_document",
      ].includes(data.code)
        ? data.code
        : [401, 403].includes(response.status)
          ? "session_expired"
          : "invalid_document";
      return Response.json(
        { code },
        {
          status: [401, 403, 429].includes(response.status)
            ? response.status
            : 422,
          headers,
        },
      );
    }
    if (
      typeof data.text !== "string" ||
      !data.text.trim() ||
      data.text.length > 20000 ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(data.text)
    )
      throw Error();
    return Response.json({ text: data.text }, { headers });
  } catch {
    return Response.json(
      { code: "service_unavailable" },
      { status: 503, headers },
    );
  }
}
