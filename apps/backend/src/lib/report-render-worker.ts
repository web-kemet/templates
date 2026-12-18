import { renderMovementReport } from "./merchant-movement-report";
import { workerData, parentPort } from "node:worker_threads";
import { renderAccountingReport, REPORT_MAX_BYTES } from "./merchant-reports";
void (async () => {
  const bytes =
    workerData.kind === "movements"
      ? await renderMovementReport(workerData.result, workerData.format)
      : await renderAccountingReport(workerData.result, workerData.format);
  if (bytes.length > REPORT_MAX_BYTES) throw Error("Too large");
  const output = Uint8Array.from(bytes);
  parentPort!.postMessage(output, [output.buffer]);
})();
