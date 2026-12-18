import { NextRequest } from "next/server";
import { cookies } from "next/headers";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const format = q.get("format");
  if (
    !["csv", "xlsx"].includes(format || "") ||
    [...q.keys()].some(
      (k) => !["from", "to", "format"].includes(k) || q.getAll(k).length !== 1,
    ) ||
    q.has("from") !== q.has("to") ||
    [q.get("from"), q.get("to")].some(
      (v) => v !== null && !/^\d{4}-\d{2}-\d{2}$/.test(v),
    )
  )
    return new Response("Invalid filters", { status: 400, headers });
  const token = (await cookies()).get("bubbles-merchant")?.value;
  if (!token) return new Response("Unavailable", { status: 401, headers });
  try {
    const response = await fetch(
      `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}/admin/merchant-reports?${q.toString()}`,
      {
        headers: { authorization: `Bearer ${token}` },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      },
    );
    if (!response.ok)
      return new Response(
        "Report unavailable. Narrow the range; incomplete accounting cannot be exported.",
        { status: response.status === 422 ? 422 : 403, headers },
      );
    const reader = response.body?.getReader();
    if (!reader) throw Error();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 8 * 1024 * 1024) throw Error();
        chunks.push(value);
      }
    } finally {
      await reader.cancel();
    }
    return new Response(Buffer.concat(chunks), {
      headers: {
        ...headers,
        "Content-Type":
          format === "xlsx"
            ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            : "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="order-accounting-v1.${format}"`,
      },
    });
  } catch {
    return new Response("Unavailable", { status: 503, headers });
  }
}
