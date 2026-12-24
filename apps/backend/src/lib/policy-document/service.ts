import { Worker } from "node:worker_threads";
import { join } from "node:path";
export const MAX_POLICY_FILE_BYTES = 2 * 1024 * 1024;
export type PolicyFormat = "txt" | "docx" | "pdf";
/** One bounded worker per process, no queue or persistent uploaded documents. */
let running = false,
  windowStart = 0,
  attempts = 0;
export async function extractPolicy(
  bytes: Buffer,
  format: PolicyFormat,
): Promise<{ text: string }> {
  if (
    !bytes.length ||
    bytes.length > MAX_POLICY_FILE_BYTES ||
    !["txt", "docx", "pdf"].includes(format)
  )
    throw Error("file_limits");
  const now = Date.now();
  if (now - windowStart >= 60000) {
    windowStart = now;
    attempts = 0;
  }
  if (running || attempts >= 10) throw Error("busy");
  running = true;
  attempts++;
  try {
    return await new Promise((resolve, reject) => {
      const worker = new Worker(join(__dirname, "extract.js"), {
        workerData: { bytes, format },
        stdout: true,
        stderr: true,
        execArgv: [],
        env: { NODE_ENV: "production" },
        resourceLimits: {
          maxOldGenerationSizeMb: 192,
          maxYoungGenerationSizeMb: 32,
        },
      });
      // Library diagnostics may include document-controlled data; never forward them.
      worker.stdout?.resume();
      worker.stderr?.resume();
      let settled = false;
      const finish = (text?: string, error = "invalid_document") => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        void worker.terminate().then(
          () => {
            if (typeof text === "string" && text.trim() && text.length <= 20000)
              resolve({ text });
            else reject(Error(error));
          },
          () => reject(Error("invalid_document")),
        );
      };
      const timer = setTimeout(() => finish(undefined, "parse_timeout"), 10000);
      worker.once("message", (m) => finish(m.text, m.error));
      worker.once("error", () => finish());
      worker.once("exit", () => finish());
    });
  } finally {
    running = false;
  }
}
