import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { nativeMoyasarTestConfiguration } from "../../../../lib/native-moyasar-configuration";
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    return res.json(nativeMoyasarTestConfiguration());
  } catch {
    return res.status(503).json({ enabled: false });
  }
}
