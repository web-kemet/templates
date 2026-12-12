import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  shippingSetup,
  saveShippingSetup,
  simpleFlatRate,
} from "../../../lib/shipping-setup";
function response(data: Awaited<ReturnType<typeof shippingSetup>>) {
  return {
    ...data,
    options: data.options.map((o) => ({
      ...o,
      editable: simpleFlatRate(o, data.currencies),
    })),
  };
}
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(response(await shippingSetup(req.scope)));
}
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.json(
    response(
      await saveShippingSetup(req.scope, req.body as Record<string, unknown>),
    ),
  );
}
