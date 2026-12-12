import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import type { MedusaContainer } from "@medusajs/framework/types";

// This checkout supports one shipping method, not split fulfillment. Resolve
// current product profiles in the backend, never trust line-item metadata.
export async function deliveryCoverage(scope: MedusaContainer, cartId: string) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data: carts } = await query.graph({
    entity: "cart",
    fields: ["id", "items.id", "items.product_id", "items.requires_shipping"],
    filters: { id: cartId },
  });
  const cart = carts[0];
  if (!cart)
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found");
  const items = (cart.items || []).filter(
    (i) => i && i.requires_shipping !== false,
  );
  const ids = [
    ...new Set(items.map((i) => i!.product_id).filter(Boolean)),
  ] as string[];
  if (!items.length || items.some((i) => !i!.product_id))
    return { supported: false, profile_id: null };
  const { data: products } = await query.graph({
    entity: "product_shipping_profile",
    fields: ["product_id", "shipping_profile_id"],
    filters: { product_id: ids },
  });
  const profiles = new Set(products.map((p) => p.shipping_profile_id));
  if (
    products.length !== ids.length ||
    profiles.size !== 1 ||
    products.some((p) => !p.shipping_profile_id)
  )
    return { supported: false, profile_id: null };
  return { supported: true, profile_id: [...profiles][0]! };
}
