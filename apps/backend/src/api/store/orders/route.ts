import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { getOrdersListWorkflow } from "@medusajs/medusa/core-flows";
import { privateHttp } from "../../../lib/private-http";
const fields = [
  "id",
  "display_id",
  "created_at",
  "currency_code",
  "total",
  "status",
  "payment_status",
  "fulfillment_status",
];
/** Retain native customer filtering/accounting/pagination, never its raw metadata projection. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  privateHttp(req, res, () => {});
  if (req.auth_context?.actor_type !== "customer" || !req.auth_context.actor_id)
    return res.status(401).json({ code: "sign_in_required" });
  const pagination = req.queryConfig.pagination;
  const { result } = await getOrdersListWorkflow(req.scope).run({
    input: {
      fields,
      variables: {
        filters: {
          ...req.filterableFields,
          is_draft_order: false,
          customer_id: req.auth_context.actor_id,
        },
        ...pagination,
        take: Math.min(pagination.take ?? 10, 50),
      },
    },
  });
  if (Array.isArray(result)) throw Error("Paginated order history unavailable");
  // Defense in depth: workflow-internal fields/relations never become public merely
  // because a native workflow version changes its default return shape.
  return res.json({
    orders: result.rows.map((row) =>
      Object.fromEntries(
        fields
          .filter((key) => Object.prototype.hasOwnProperty.call(row, key))
          .map((key) => [
            key,
            (row as unknown as Record<string, unknown>)[key],
          ]),
      ),
    ),
    count: result.metadata.count,
    offset: result.metadata.skip,
    limit: result.metadata.take,
  });
}
