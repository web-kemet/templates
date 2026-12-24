import { dirname, join } from "node:path";
import { parentPort, workerData } from "node:worker_threads";
const MAX_TEXT = 20000;
function clean(text: string) {
  text = text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .trim();
  if (
    !text ||
    text.length > MAX_TEXT ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)
  )
    throw Error("text_limits");
  return text;
}
async function extract() {
  // Uploaded documents never cause outbound fetches; bundled PDF resources are local.
  globalThis.fetch = async () => {
    throw Error("Remote resources disabled");
  };
  const bytes = Buffer.from(workerData.bytes);
  if (workerData.format === "txt") {
    if (bytes.length > 80 * 1024) throw Error("file_limits");
    return clean(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  }
  if (workerData.format === "docx") {
    const { checkedDocx } = await import("./docx.js");
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer: checkedDocx(bytes) });
    return clean(result.value);
  }
  if (
    workerData.format !== "pdf" ||
    !bytes.subarray(0, 8).toString("ascii").startsWith("%PDF-")
  )
    throw Error("invalid_document");
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({
    data: Uint8Array.from(bytes),
    useWorkerFetch: false,
    standardFontDataUrl: join(
      dirname(require.resolve("pdfjs-dist/package.json")),
      "standard_fonts/",
    ),
    cMapUrl: join(
      dirname(require.resolve("pdfjs-dist/package.json")),
      "cmaps/",
    ),
    cMapPacked: true,
    wasmUrl: join(dirname(require.resolve("pdfjs-dist/package.json")), "wasm/"),
    useSystemFonts: false,
    disableFontFace: true,
    stopAtErrors: true,
  });
  try {
    const document = await task.promise;
    if (document.numPages > 20) throw Error("page_limits");
    let text = "";
    for (let n = 1; n <= document.numPages; n++) {
      const page = await document.getPage(n);
      const content = await page.getTextContent();
      for (const item of content.items) {
        if ("str" in item) text += item.str + (item.hasEOL ? "\n" : " ");
        if (text.length > MAX_TEXT) throw Error("text_limits");
      }
      text += "\n\n";
      page.cleanup();
    }
    if (!text.trim()) throw Error("no_text");
    return clean(text);
  } finally {
    await task.destroy();
  }
}
void extract()
  .then((text) => parentPort?.postMessage({ text }))
  .catch((error) => {
    const message =
      error?.name === "PasswordException"
        ? "protected_pdf"
        : ["text_limits", "file_limits", "page_limits", "no_text"].includes(
              error?.message,
            )
          ? error.message
          : "invalid_document";
    parentPort?.postMessage({ error: message });
  });
