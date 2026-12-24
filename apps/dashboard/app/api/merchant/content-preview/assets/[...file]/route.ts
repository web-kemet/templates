import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { currentMerchant } from "../../../../../../lib/medusa-admin";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ file: string[] }> },
) {
  if (!(await currentMerchant()))
    return new Response(null, { status: 401, headers });
  const { file } = await params;
  if (
    file.length < 1 ||
    file.length > 2 ||
    !file.every((part) =>
      /^[a-zA-Z0-9_-]+(?:\.(?:webp|png|svg))?$/.test(part),
    ) ||
    !/\.(webp|png|svg)$/.test(file.at(-1) || "")
  )
    return new Response(null, { status: 404, headers });
  try {
    const bytes = await readFile(
      resolve(process.cwd(), "../storefront/public/bubbles", ...file),
    );
    const extension = file.at(-1)!.split(".").at(-1);
    return new Response(bytes, {
      headers: {
        ...headers,
        "Content-Type":
          extension === "svg" ? "image/svg+xml" : `image/${extension}`,
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch {
    return new Response(null, { status: 404, headers });
  }
}
