import { Worker } from "node:worker_threads";
import { join } from "node:path";
import { MAX_FILE_BYTES } from "./spreadsheet";
export async function boundedParse(
  bytes: Buffer,
  format: "csv" | "xlsx",
): Promise<string[][]> {
  if (!bytes.length || bytes.length > MAX_FILE_BYTES)
    throw Error("File must be 1–256 KiB");
  return new Promise((resolve, reject) => {
    const w = new Worker(join(__dirname, "parser-worker.js"), {
      workerData: { bytes, format },
      env: { NODE_ENV: "production" },
      execArgv: [],
      resourceLimits: {
        maxOldGenerationSizeMb: 192,
        maxYoungGenerationSizeMb: 32,
      },
    });
    let settled = false;
    const end = (rows?: string[][]) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void w.terminate();
      rows
        ? resolve(rows)
        : reject(
            Error(
              "Invalid or oversized spreadsheet; use the version-1 template",
            ),
          );
    };
    const timer = setTimeout(() => end(), 8000);
    w.once("message", (m) => end(m.rows));
    w.once("error", () => end());
    w.once("exit", () => end());
  });
}
