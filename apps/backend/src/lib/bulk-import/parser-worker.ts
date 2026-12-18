import { parentPort, workerData } from "node:worker_threads";
import { parseSpreadsheet } from "./spreadsheet";
void parseSpreadsheet(Buffer.from(workerData.bytes), workerData.format)
  .then((rows) => parentPort?.postMessage({ rows }))
  .catch(() => parentPort?.postMessage({ error: true }));
