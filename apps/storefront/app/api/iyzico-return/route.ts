import { nativeIyzicoTestRequested } from "../../../lib/native-iyzico-policy";
export const dynamic = "force-dynamic";
/** Untrusted provider/browser callback: no payment/session/cart mutation and no
 * token persistence. Native cookie-owned verification happens only after return. */
export async function POST(request: Request) {
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow",
  };
  if (!nativeIyzicoTestRequested(process.env))
    return new Response(null, { status: 404, headers });
  const reader = request.body?.getReader();
  let length = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(Error("Callback body deadline")), 5000);
  });
  try {
    if (reader)
      for (;;) {
        const part = await Promise.race([reader.read(), deadline]);
        if (part.done) break;
        length += part.value.byteLength;
        if (length > 4096) {
          await reader.cancel();
          return new Response(null, { status: 413, headers });
        }
      }
  } catch {
    await reader?.cancel().catch(() => {});
    return new Response(null, { status: 408, headers });
  } finally {
    clearTimeout(timer);
    reader?.releaseLock();
  }
  // A fixed relative redirect cannot be replaced by callback fields, query, Host
  // or Referer. Neither a token nor a claimed payment status reaches the URL.
  return new Response(null, {
    status: 303,
    headers: { ...headers, Location: "/en/iyzico-return" },
  });
}
