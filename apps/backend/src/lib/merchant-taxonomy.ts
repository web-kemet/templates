import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  createCollectionsWorkflow,
  updateCollectionsWorkflow,
  deleteCollectionsWorkflow,
  createProductCategoriesWorkflow,
  updateProductCategoriesWorkflow,
  deleteProductCategoriesWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows";
import { customerMerchantActor } from "./merchant-customers";
export const TAXONOMY_LIMIT = 500;
export class TaxonomyError extends Error {
  constructor(public status: number) {
    super("Taxonomy request unavailable");
  }
}
function fail(status = 400): never {
  throw new TaxonomyError(status);
}
const digest = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
function text(v: unknown, max: number, required = true) {
  if (
    typeof v !== "string" ||
    v.length > max ||
    (required && !v.trim()) ||
    /[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/.test(v)
  )
    fail();
  return v.trim().normalize("NFC");
}
export function taxonomyId(
  v: unknown,
  kind: "collection" | "category" | "product",
) {
  const prefix = { collection: "pcol", category: "pcat", product: "prod" }[
    kind
  ];
  if (
    typeof v !== "string" ||
    !new RegExp(`^${prefix}_[A-Za-z0-9]{1,100}$`).test(v)
  )
    fail();
  return v;
}
export function taxonomyCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) fail();
  const b = raw as Record<string, unknown>;
  const kind = b.kind;
  if (kind !== "collection" && kind !== "category" && kind !== "product")
    fail();
  const operation = b.operation;
  if (
    !["create", "update", "delete", "assign"].includes(String(operation)) ||
    (kind === "product") !== (operation === "assign")
  )
    fail();
  const allowed =
    operation === "assign"
      ? [
          "kind",
          "operation",
          "id",
          "revision",
          "confirm",
          "collection_id",
          "category_ids",
        ]
      : operation === "delete"
        ? ["kind", "operation", "id", "revision", "confirm", "confirm_handle"]
        : [
            "kind",
            "operation",
            "id",
            "revision",
            "confirm",
            "name",
            "handle",
            ...(kind === "category"
              ? [
                  "description",
                  "parent_category_id",
                  "rank",
                  "is_active",
                  "is_internal",
                ]
              : []),
          ];
  if (
    Object.keys(b).some((k) => !allowed.includes(k)) ||
    b.confirm !== true ||
    typeof b.revision !== "string" ||
    !/^[a-f0-9]{64}$/.test(b.revision)
  )
    fail();
  const id =
    operation === "create"
      ? b.id === undefined
        ? ""
        : fail()
      : taxonomyId(b.id, kind);
  if (operation === "assign") {
    const collection_id =
      b.collection_id === null
        ? null
        : taxonomyId(b.collection_id, "collection");
    if (!Array.isArray(b.category_ids) || b.category_ids.length > 100) fail();
    const category_ids = b.category_ids
      .map((v) => taxonomyId(v, "category"))
      .sort();
    if (new Set(category_ids).size !== category_ids.length) fail();
    return {
      kind,
      operation,
      id,
      revision: b.revision,
      collection_id,
      category_ids,
    };
  }
  if (operation === "delete")
    return {
      kind,
      operation,
      id,
      revision: b.revision,
      confirm_handle: text(b.confirm_handle, 100),
    };
  const name = text(b.name, 200),
    handle = text(b.handle, 100);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(handle)) fail();
  const category =
    kind === "category"
      ? {
          description: text(b.description, 2000, false),
          parent_category_id:
            b.parent_category_id === null
              ? null
              : taxonomyId(b.parent_category_id, "category"),
          rank: b.rank,
          is_active: b.is_active,
          is_internal: b.is_internal,
        }
      : undefined;
  if (
    category &&
    (!Number.isSafeInteger(category.rank) ||
      Number(category.rank) < 0 ||
      Number(category.rank) > 10000 ||
      typeof category.is_active !== "boolean" ||
      typeof category.is_internal !== "boolean")
  )
    fail();
  return { kind, operation, id, revision: b.revision, name, handle, category };
}
export function validateCategoryParent(
  rows: { id: string; parent_category_id: string | null }[],
  id: string,
  parent: string | null,
) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const seen = new Set([id]);
  let depth = 0;
  while (parent) {
    if (seen.has(parent) || ++depth > 32) fail();
    seen.add(parent);
    const row = byId.get(parent);
    if (!row) fail();
    parent = row.parent_category_id;
  }
  // Reparenting an entire subtree must also preserve the 32-level bound.
  const descend = (target: string, level: number, trail: Set<string>) => {
    if (level > 32 || trail.has(target)) fail();
    const next = new Set(trail).add(target);
    for (const row of rows)
      if (row.parent_category_id === target) descend(row.id, level + 1, next);
  };
  descend(id, depth + 1, new Set());
}
export type TaxonomyState = Awaited<ReturnType<typeof snapshot>>;
async function snapshot(scope: MedusaContainer, productId?: string) {
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    await trx.raw("set transaction isolation level repeatable read, read only");
    await trx.raw("set local statement_timeout = '2000ms'");
    const collections = await trx("product_collection as c")
      .whereNull("c.deleted_at")
      .select(
        "c.id",
        "c.updated_at",
        trx.raw("left(c.title,201) as name"),
        trx.raw("left(c.handle,101) as handle"),
        trx.raw(
          "(select count(*)::int from product p where p.collection_id=c.id) as product_count",
        ),
      )
      .orderBy("c.id")
      .limit(TAXONOMY_LIMIT + 1);
    const categories = await trx("product_category as c")
      .whereNull("c.deleted_at")
      .select(
        "c.id",
        "c.parent_category_id",
        "c.is_active",
        "c.is_internal",
        "c.rank",
        "c.updated_at",
        trx.raw("left(c.name,201) as name"),
        trx.raw("left(c.handle,101) as handle"),
        trx.raw("left(c.description,2001) as description"),
        trx.raw(
          "(select count(*)::int from product_category_product p where p.product_category_id=c.id) as product_count",
        ),
        trx.raw(
          "(select count(*)::int from product_category p where p.parent_category_id=c.id and p.deleted_at is null) as child_count",
        ),
      )
      .orderBy("c.id")
      .limit(TAXONOMY_LIMIT + 1);
    if (
      collections.length > TAXONOMY_LIMIT ||
      categories.length > TAXONOMY_LIMIT
    )
      fail(422);
    for (const row of [...collections, ...categories]) {
      text(row.name, 200);
      text(row.handle, 100);
      if ("description" in row) text(row.description, 2000, false);
    }
    // Native category trees can be modified elsewhere; do not expose a broken tree as editable.
    for (const row of categories)
      validateCategoryParent(categories, row.id, row.parent_category_id);
    const revision = digest([collections, categories]);
    let product: {
      id: string;
      collection_id: string | null;
      category_ids: string[];
      revision: string;
    } | null = null;
    if (productId) {
      const row = await trx("product")
        .where({ id: productId })
        .whereNull("deleted_at")
        .select("id", "collection_id", "updated_at")
        .first();
      if (!row) fail(404);
      const links = await trx("product_category_product")
        .where({ product_id: productId })
        .select("product_category_id")
        .orderBy("product_category_id")
        .limit(101);
      if (
        links.length > 100 ||
        links.some(
          (l) => !categories.some((c) => c.id === l.product_category_id),
        ) ||
        (row.collection_id &&
          !collections.some((c) => c.id === row.collection_id))
      )
        fail(422);
      product = {
        id: row.id,
        collection_id: row.collection_id,
        category_ids: links.map((l) => l.product_category_id),
        revision: digest([revision, row, links]),
      };
    }
    return {
      collections,
      categories,
      revision,
      product,
      limit: TAXONOMY_LIMIT,
    };
  });
}
export async function readTaxonomy(
  scope: MedusaContainer,
  actor: unknown,
  product?: unknown,
) {
  customerMerchantActor(actor);
  return snapshot(
    scope,
    product === undefined ? undefined : taxonomyId(product, "product"),
  );
}
export async function writeTaxonomy(
  scope: MedusaContainer,
  actor: unknown,
  raw: unknown,
) {
  customerMerchantActor(actor);
  const c = taxonomyCommand(raw);
  return scope
    .resolve(Modules.LOCKING)
    .execute("merchant-taxonomy", async () => {
      const current = await snapshot(
        scope,
        c.kind === "product" ? c.id : undefined,
      );
      if (
        (c.kind === "product"
          ? current.product?.revision
          : current.revision) !== c.revision
      )
        fail(409);
      if (c.operation === "assign") {
        if (
          (c.collection_id &&
            !current.collections.some((r) => r.id === c.collection_id)) ||
          c.category_ids!.some(
            (id) => !current.categories.some((r) => r.id === id),
          )
        )
          fail();
        await updateProductsWorkflow(scope).run({
          input: {
            selector: { id: c.id },
            update: {
              collection_id: c.collection_id,
              category_ids: c.category_ids!,
            },
          },
        });
        return { id: c.id };
      }
      const rows =
        c.kind === "collection" ? current.collections : current.categories;
      if (c.operation === "create" && rows.length >= TAXONOMY_LIMIT) fail(422);
      const row =
        c.operation === "create" ? null : rows.find((r) => r.id === c.id);
      if (c.operation !== "create" && !row) fail(404);
      if (c.operation === "delete") {
        if (
          row!.handle !== c.confirm_handle ||
          row!.product_count > 0 ||
          (c.kind === "category" &&
            current.categories.some((r) => r.parent_category_id === c.id))
        )
          fail(409);
        if (c.kind === "collection")
          await deleteCollectionsWorkflow(scope).run({
            input: { ids: [c.id] },
          });
        else
          await deleteProductCategoriesWorkflow(scope).run({ input: [c.id] });
        return { id: c.id };
      }
      if (rows.some((r) => r.handle === c.handle && r.id !== c.id)) fail(409);
      if (c.kind === "collection") {
        if (c.operation === "create") {
          const { result } = await createCollectionsWorkflow(scope).run({
            input: { collections: [{ title: c.name!, handle: c.handle! }] },
          });
          return { id: result[0].id };
        }
        await updateCollectionsWorkflow(scope).run({
          input: {
            selector: { id: c.id },
            update: { title: c.name, handle: c.handle },
          },
        });
      } else {
        validateCategoryParent(
          current.categories,
          c.id || "new",
          c.category!.parent_category_id,
        );
        const update = {
          name: c.name!,
          handle: c.handle!,
          description: c.category!.description,
          parent_category_id: c.category!.parent_category_id,
          rank: Number(c.category!.rank),
          is_active: c.category!.is_active as boolean,
          is_internal: c.category!.is_internal as boolean,
        };
        if (c.operation === "create") {
          const { result } = await createProductCategoriesWorkflow(scope).run({
            input: { product_categories: [update] },
          });
          return { id: result[0].id };
        }
        await updateProductCategoriesWorkflow(scope).run({
          input: { selector: { id: c.id }, update },
        });
      }
      return { id: c.id };
    });
}
