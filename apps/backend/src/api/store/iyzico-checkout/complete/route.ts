import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { nativeIyzicoHttp } from "../../../../lib/native-iyzico-http";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  return nativeIyzicoHttp(req, res, "complete");
}
