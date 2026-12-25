import {
  merchantPrivateHeaders,
  merchantFileType,
} from "../../../../lib/merchant-http";
import { reportRange } from "@bubbles/reporting";
import { NextRequest } from "next/server";
import { cookies } from "next/headers";
const headers = merchantPrivateHeaders;
export async function GET(req: NextRequest) {
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return new Response("Unavailable", { status: 403, headers });
  const q = req.nextUrl.searchParams;
  let format = q.get("format");
  let movements = q.get("dataset") === "movements";
  const job = q.get("job");
  try {
    if (job) {
      if (q.size !== 1 || !/^rpt_[a-f0-9]{32}$/.test(job)) throw Error();
    } else if (
      !["csv", "xlsx"].includes(format || "") ||
      [...q.keys()].some((k) => q.getAll(k).length !== 1)
    )
      throw Error();
    if (!job) reportRange(Object.fromEntries(q));
  } catch {
    return new Response("Invalid filters", { status: 400, headers });
  }
  const token = (await cookies()).get("bubbles-merchant")?.value;
  if (!token) return new Response("Unavailable", { status: 401, headers });
  try {
    const response = await fetch(
      `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}/admin/${job ? `merchant-report-jobs/${job}/download` : `merchant-reports?${q.toString()}`}`,
      {
        headers: { authorization: `Bearer ${token}` },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      },
    );
    if (!response.ok) {
      await response.body?.cancel();
      return new Response(
        "Report unavailable. Narrow the range; incomplete accounting cannot be exported.",
        { status: response.status === 422 ? 422 : 403, headers },
      );
    }
    const type = response.headers.get("content-type")?.split(";")[0];
    if (job)
      movements =
        response.headers.get("content-disposition") ===
        `attachment; filename="payment-movements-v1.${type === "text/csv" ? "csv" : "xlsx"}"`;
    if (job) {
      if (type === "text/csv") format = "csv";
      else if (
        type ===
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      )
        format = "xlsx";
      else {
        await response.body?.cancel();
        throw Error();
      }
    }
    if (!merchantFileType(response, format === "xlsx" ? "xlsx" : "csv")) {
      await response.body?.cancel();
      throw Error("Unexpected file");
    }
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
        "Content-Disposition": `attachment; filename="${movements ? "payment-movements-v1" : "order-accounting-v1"}.${format}"`,
      },
    });
  } catch {
    return new Response("Unavailable", { status: 503, headers });
  }
}
