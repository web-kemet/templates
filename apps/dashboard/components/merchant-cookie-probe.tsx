"use client";
import { useEffect, useState } from "react";
export function MerchantCookieProbe({ ar }: { ar: boolean }) {
  const [result, setResult] = useState<string>("checking");
  useEffect(() => {
    let active = true;
    const secure = location.protocol === "https:";
    const attributes = `; Path=/; Max-Age=60; SameSite=${secure ? "None" : "Lax"}${secure ? "; Secure; Partitioned" : ""}`;
    async function run() {
      try {
        document.cookie = `_bubbles_probe_js=1${attributes}`;
        const browserReadable = document.cookie
          .split(";")
          .some((c) => c.trim() === "_bubbles_probe_js=1");
        const send = async (phase: string) => {
          const response = await fetch("/api/merchant/probe", {
            method: "POST",
            credentials: "include",
            cache: "no-store",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ phase, browserReadable }),
          });
          if (!response.ok) throw new Error();
          return response.json();
        };
        await send("issue");
        const report = await send("report");
        if (active)
          setResult(
            !browserReadable
              ? "browser-storage"
              : !report.jsCookieReturned
                ? "request-transport"
                : !report.httpCookieReturned
                  ? "response-cookie"
                  : "working",
          );
      } catch {
        if (active) setResult("unavailable");
      } finally {
        document.cookie = `_bubbles_probe_js=; Path=/; Max-Age=0; SameSite=${secure ? "None" : "Lax"}${secure ? "; Secure; Partitioned" : ""}`;
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, []);
  const labels: Record<string, [string, string]> = {
    checking: ["Checking embedded session storage…", "جارٍ فحص تخزين الجلسة…"],
    working: [
      "Session-cookie round trip passed.",
      "نجح اختبار حفظ ملف الجلسة وإعادته.",
    ],
    "browser-storage": [
      "Chrome did not make the disposable test cookie readable in this preview.",
      "لم يُتح Chrome قراءة ملف الاختبار في هذه المعاينة.",
    ],
    "request-transport": [
      "The test cookie is readable in the browser but did not reach the server. The preview request path is losing it. Sign-in cannot persist through this path; Arena preview support or a cookie-preserving deployment is needed.",
      "ملف الاختبار مقروء في المتصفح لكنه لم يصل إلى الخادم عبر المعاينة. يلزم دعم Arena لمسار المعاينة أو نشر يدعم ملفات الجلسة؛ لا حاجة لتغيير الحساب.",
    ],
    "response-cookie": [
      "A browser-created cookie reached the server, but the server-set test cookie did not return. The response-cookie path needs investigation.",
      "وصل ملف المتصفح لكن ملف الاختبار الصادر من الخادم لم يُعد. يلزم فحص مسار الاستجابة.",
    ],
    unavailable: [
      "The embedded cookie test could not complete.",
      "تعذّر إكمال اختبار ملفات الجلسة.",
    ],
  };
  return (
    <aside className="m-notice" data-cookie-probe={result}>
      <strong>{ar ? "فحص المعاينة" : "Preview diagnostic"}</strong>
      <p role="status">{labels[result][ar ? 1 : 0]}</p>
      <small>
        {ar
          ? "اختبار مؤقّت بلا كلمات مرور أو رموز جلسة."
          : "Temporary disposable-cookie test; no passwords or session tokens."}
      </small>
    </aside>
  );
}
