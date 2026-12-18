import { createHash, randomUUID } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import {
  ContainerRegistrationKeys,
  Modules,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  createProductsWorkflow,
  createInventoryLevelsWorkflow,
} from "@medusajs/medusa/core-flows";
import { boundedParse } from "./parse";
import { skuKey, IMPORT_COLUMNS } from "./turkish";
import { MAX_FILE_BYTES } from "./spreadsheet";
import { validateRows, type ImportRow, type ImportProduct } from "./validation";
export const digest = (v: unknown) =>
  createHash("sha256")
    .update(
      JSON.stringify(v, (_key, value) =>
        value && typeof value === "object" && !Array.isArray(value)
          ? Object.fromEntries(
              Object.keys(value)
                .sort()
                .map((k) => [k, value[k]]),
            )
          : value,
      ),
    )
    .digest("hex");
const dbFor = (s: MedusaContainer) =>
  s.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
function reject(message: string): never {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message);
}
export function actorId(actor: unknown): string {
  if (typeof actor !== "string" || !/^user_[A-Za-z0-9]+$/.test(actor))
    reject("Merchant required");
  return actor;
}
function identity(id: string) {
  if (!/^imp_[a-f0-9]{32}$/.test(id)) reject("Import unavailable");
}
export async function importSetup(s: MedusaContainer) {
  const stores = await s
    .resolve(Modules.STORE)
    .listStores({}, { relations: ["supported_currencies"], take: 2 });
  const locations = await s
    .resolve(Modules.STOCK_LOCATION)
    .listStockLocations({}, { take: 2 });
  const profiles = await s
    .resolve(Modules.FULFILLMENT)
    .listShippingProfiles({ type: "default" }, { take: 2 });
  if (
    stores.length !== 1 ||
    locations.length !== 1 ||
    profiles.length !== 1 ||
    !stores[0].default_sales_channel_id
  )
    reject(
      "Configure one store, one shipping point, a default shipping profile and default sales channel first",
    );
  const { data: linked } = await s
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({
      entity: "stock_location",
      fields: ["id", "sales_channels.id"],
      filters: { id: locations[0].id },
    });
  if (
    !linked[0]?.sales_channels?.some(
      (c) => c?.id === stores[0].default_sales_channel_id,
    )
  )
    reject("Link the shipping point to the default sales channel first");
  const currencies = (stores[0].supported_currencies || [])
    .map((c) => c.currency_code)
    .sort();
  if (!currencies.length) reject("Configure store currencies first");
  return {
    location_id: locations[0].id,
    location_name: locations[0].name,
    channel_id: stores[0].default_sales_channel_id,
    profile_id: profiles[0].id,
    currencies,
  };
}
export async function checkReferences(
  s: MedusaContainer,
  products: ImportProduct[],
  setup: Awaited<ReturnType<typeof importSetup>>,
) {
  const db = dbFor(s),
    rows = products.flatMap((p) => p.rows);
  const handles = [...new Set(products.map((p) => p.handle))],
    skus = [...new Set(rows.map((r) => skuKey(r.sku)))];
  const categoryIds = [
    ...new Set(
      rows
        .flatMap((r) => r.category_ids.split("|").slice(0, 10))
        .filter((id) => /^pcat_[A-Za-z0-9]{1,95}$/.test(id)),
    ),
  ];
  const collectionIds = [
    ...new Set(
      rows
        .map((r) => r.collection_id)
        .filter((id) => /^pcol_[A-Za-z0-9]{1,95}$/.test(id)),
    ),
  ];
  const [existingHandles, variantSkus, inventorySkus, categories, collections] =
    await Promise.all([
      db("product").distinct("handle").whereIn("handle", handles),
      db("product_variant")
        .distinct(db.raw("lower(translate(sku,'ÇĞİÖŞÜı','çğiöşüi')) as sku"))
        .whereRaw(
          "lower(translate(sku,'ÇĞİÖŞÜı','çğiöşüi')) = any(?::text[])",
          [skus],
        ),
      db("inventory_item")
        .distinct(db.raw("lower(translate(sku,'ÇĞİÖŞÜı','çğiöşüi')) as sku"))
        .whereRaw(
          "lower(translate(sku,'ÇĞİÖŞÜı','çğiöşüi')) = any(?::text[])",
          [skus],
        ),
      db("product_category")
        .select("id")
        .whereIn("id", categoryIds)
        .whereNull("deleted_at"),
      db("product_collection")
        .select("id")
        .whereIn("id", collectionIds)
        .whereNull("deleted_at"),
    ]);
  const handleSet = new Set(existingHandles.map((r) => r.handle)),
    skuSet = new Set([...variantSkus, ...inventorySkus].map((r) => r.sku)),
    categorySet = new Set(categories.map((r) => r.id)),
    collectionSet = new Set(collections.map((r) => r.id));
  for (const p of products)
    for (const row of p.rows) {
      if (handleSet.has(p.handle)) row.errors.push("handle_already_exists");
      if (skuSet.has(skuKey(row.sku))) row.errors.push("sku_already_exists");
      if (!setup.currencies.includes(row.currency_code))
        row.errors.push("currency_not_enabled");
      if (row.collection_id && !collectionSet.has(row.collection_id))
        row.errors.push("collection_not_found");
      if (
        row.category_ids &&
        row.category_ids
          .split("|")
          .slice(0, 10)
          .some((id) => !categorySet.has(id))
      )
        row.errors.push("category_not_found");
    }
}
async function owned(s: MedusaContainer, actor: string, id: string) {
  identity(id);
  actorId(actor);
  const row = await dbFor(s)("merchant_import_job")
    .where({ id, actor_id: actor })
    .first();
  if (!row) reject("Import unavailable");
  return row;
}
export async function previewImport(
  s: MedusaContainer,
  actor: string,
  bytes: Buffer,
  format: "csv" | "xlsx",
) {
  actorId(actor);
  if (!bytes.length || bytes.length > MAX_FILE_BYTES)
    reject("File must be 1–256 KiB");
  const db = dbFor(s);
  // Durable budget before parser allocation. One merchant, no unbounded parsing endpoint.
  const id = "imp_" + randomUUID().replace(/-/g, "");
  const rows = await db.transaction(async (trx) => {
    await trx.raw("select pg_advisory_xact_lock(76124109)");
    const n = await trx("merchant_import_audit")
      .where({ actor_id: actor, event: "upload" })
      .where("created_at", ">", db.raw("clock_timestamp()-interval '1 day'"))
      .count("* as n")
      .first();
    if (Number(n?.n) >= 10)
      reject(
        "Daily upload limit reached (10); use an existing preview or try tomorrow",
      );
    // Budget is committed separately, including invalid files.
    await trx("merchant_import_job").insert({
      id,
      actor_id: actor,
      state: "invalid",
      source_hash: createHash("sha256").update(bytes).digest("hex"),
      preview_hash: digest(null),
      payload: { rows: [], products: [] },
      setup: {},
    });
    await trx("merchant_import_audit").insert({
      job_id: id,
      actor_id: actor,
      event: "upload",
    });
    return id;
  });
  try {
    const parsed = validateRows(await boundedParse(bytes, format));
    const setup = await importSetup(s);
    await checkReferences(s, parsed.products, setup);
    const payload = { rows: parsed.rows, products: parsed.products };
    const hash = digest({ payload, setup });
    await db("merchant_import_job")
      .where({ id: rows })
      .update({
        payload,
        setup,
        preview_hash: hash,
        state: parsed.rows.some((r) => r.errors.length) ? "invalid" : "preview",
      });
    return readImport(s, actor, id);
  } catch {
    reject(
      "Upload could not be validated. Use the version-1 template, supported store currencies, at most 200 rows / 50 products / 256 KiB, and plain values only. Check store/shipping setup.",
    );
  }
}
export async function readImport(
  s: MedusaContainer,
  actor: string,
  id: string,
) {
  const r = await owned(s, actor, id);
  const items = await dbFor(s)("merchant_import_item")
    .where({ job_id: id })
    .select("handle", "lines", "state", "product_id", "code")
    .orderBy("handle");
  return {
    id: r.id,
    state: r.state,
    preview_hash: r.preview_hash,
    created_at: r.created_at,
    expires_at: r.expires_at,
    setup: r.setup,
    rows: r.payload.rows as ImportRow[],
    product_count: r.payload.products.length,
    items,
  };
}
export async function listImports(s: MedusaContainer, actor: string) {
  actorId(actor);
  return dbFor(s)("merchant_import_job")
    .where({ actor_id: actor })
    .select("id", "state", "created_at", "finished_at")
    .orderBy("created_at", "desc")
    .limit(20);
}
export async function confirmImport(
  s: MedusaContainer,
  actor: string,
  id: string,
  hash: string,
  confirm: boolean,
) {
  const db = dbFor(s);
  await owned(s, actor, id);
  if (!confirm || !/^[a-f0-9]{64}$/.test(hash))
    reject("Explicit confirmation and unchanged preview required");
  await db.transaction(async (trx) => {
    await trx.raw("select pg_advisory_xact_lock(76124109)");
    const r = await trx("merchant_import_job")
      .where({ id, actor_id: actor })
      .forUpdate()
      .first();
    if (
      r.preview_hash !== hash ||
      digest({ payload: r.payload, setup: r.setup }) !== hash
    )
      reject("Preview changed");
    if (["queued", "running", "complete", "review"].includes(r.state)) return;
    if (r.state !== "preview" || new Date(r.expires_at).getTime() <= Date.now())
      reject("Preview expired or invalid; upload again");
    if (
      await trx("merchant_import_job")
        .whereIn("state", ["queued", "running"])
        .first()
    )
      reject("Another import is active; finish it first");
    const setup = await importSetup(s);
    if (digest(setup) !== digest(r.setup))
      reject("Store setup changed; upload again");
    const parsed = validateRows(
      (r.payload.rows as ImportRow[]).map((row) =>
        IMPORT_COLUMNS.map((key) => row[key] || ""),
      ),
    );
    await checkReferences(s, parsed.products, setup);
    if (parsed.rows.some((r) => r.errors.length))
      reject("Catalog changed or rows invalid; upload again");
    await trx("merchant_import_item").insert(
      parsed.products.map((p) => ({
        job_id: id,
        handle: p.handle,
        lines: JSON.stringify(p.lines),
        state: "pending",
      })),
    );
    await trx("merchant_import_job")
      .where({ id })
      .update({ state: "queued", confirmed_at: trx.raw("clock_timestamp()") });
    await trx("merchant_import_audit").insert({
      job_id: id,
      actor_id: actor,
      event: "confirmed",
    });
  });
  return readImport(s, actor, id);
}
export async function cancelImport(
  s: MedusaContainer,
  actor: string,
  id: string,
) {
  await owned(s, actor, id);
  const db = dbFor(s);
  await db.transaction(async (trx) => {
    const r = await trx("merchant_import_job")
      .where({ id, actor_id: actor })
      .forUpdate()
      .first();
    if (!["preview", "invalid", "queued", "running"].includes(r.state)) return;
    // In-flight item may finish. Never undo native products or restart an uncertain item.
    await trx("merchant_import_item")
      .where({ job_id: id, state: "pending" })
      .update({
        state: "rejected",
        code: "canceled_before_start",
        finished_at: trx.raw("clock_timestamp()"),
      });
    await trx("merchant_import_job")
      .where({ id })
      .update({ state: "canceled", finished_at: trx.raw("clock_timestamp()") });
    await trx("merchant_import_audit").insert({
      job_id: id,
      actor_id: actor,
      event: "canceled",
    });
  });
  return readImport(s, actor, id);
}
/** Create-only native workflows. No existing product, price, stock or active checkout is mutated. */
export async function processImport(s: MedusaContainer) {
  const db = dbFor(s);
  const claim = await db.transaction(async (trx) => {
    const job = await trx("merchant_import_job")
      .whereIn("state", ["queued", "running"])
      .orderBy("created_at")
      .forUpdate()
      .skipLocked()
      .first();
    if (!job) return null;
    // A durable running item is never taken over or retried, even after a crash.
    if (
      await trx("merchant_import_item")
        .where({ job_id: job.id, state: "running" })
        .first()
    )
      return null;
    const item = await trx("merchant_import_item")
      .where({ job_id: job.id, state: "pending" })
      .orderBy("handle")
      .forUpdate()
      .first();
    if (!item) {
      const bad = await trx("merchant_import_item")
        .where({ job_id: job.id })
        .whereIn("state", ["review", "rejected"])
        .first();
      await trx("merchant_import_job")
        .where({ id: job.id })
        .update({
          state: bad ? "review" : "complete",
          finished_at: trx.raw("clock_timestamp()"),
        });
      return null;
    }
    await trx("merchant_import_item")
      .where({ job_id: job.id, handle: item.handle })
      .update({ state: "running", started_at: trx.raw("clock_timestamp()") });
    await trx("merchant_import_job")
      .where({ id: job.id })
      .update({ state: "running" });
    await trx("merchant_import_audit").insert({
      job_id: job.id,
      actor_id: job.actor_id,
      event: "product_claimed",
      handle: item.handle,
    });
    return { job, item };
  });
  if (!claim) return { state: "idle" };
  const { job, item } = claim;
  let productId: string | undefined,
    dispatched = false;
  try {
    if (digest({ payload: job.payload, setup: job.setup }) !== job.preview_hash)
      throw Error("changed");
    const setup = await importSetup(s);
    if (digest(setup) !== digest(job.setup)) throw Error("setup");
    const p = job.payload.products.find(
      (p: ImportProduct) => p.handle === item.handle,
    ) as ImportProduct;
    if (!p) throw Error("missing");
    await checkReferences(s, [p], setup);
    if (p.rows.some((r) => r.errors.length)) throw Error("catalog");
    const r = p.rows[0];
    dispatched = true;
    const { result } = await createProductsWorkflow(s).run({
      input: {
        products: [
          {
            title: r.title_ar || r.title_tr || r.title_en,
            handle: p.handle,
            description:
              r.description_ar || r.description_tr || r.description_en,
            status: "draft",
            shipping_profile_id: setup.profile_id,
            metadata: {
              title_tr: r.title_tr || "",
              description_tr: r.description_tr || "",
              bulk_import_language: r.title_tr ? "tr" : "en-ar",
              title_ar: r.title_ar,
              title_en: r.title_en,
              description_ar: r.description_ar,
              description_en: r.description_en,
              bulk_import_job: job.id,
            },
            sales_channels: [{ id: setup.channel_id }],
            ...(r.collection_id ? { collection_id: r.collection_id } : {}),
            category_ids: r.category_ids ? r.category_ids.split("|") : [],
            options: [
              {
                title: r.option_name,
                values: p.rows.map((row) => row.option_value),
              },
            ],
            variants: p.rows.map((row) => ({
              title: row.option_value,
              sku: row.sku,
              manage_inventory: true,
              allow_backorder: false,
              options: { [r.option_name]: row.option_value },
              prices: [
                { currency_code: row.currency_code, amount: Number(row.price) },
              ],
            })),
          },
        ],
      },
    });
    productId = result[0].id;
    await db("merchant_import_item")
      .where({ job_id: job.id, handle: item.handle, state: "running" })
      .update({ product_id: productId });
    const { data: variants } = await s
      .resolve(ContainerRegistrationKeys.QUERY)
      .graph({
        entity: "product_variant",
        fields: [
          "id",
          "sku",
          "product_id",
          "inventory_items.inventory_item_id",
        ],
        filters: { product_id: productId },
      });
    if (variants.length !== p.rows.length) throw Error("inventory");
    const levels = p.rows.map((row) => {
      const matches = variants.filter((v) => v.sku === row.sku);
      const links = matches[0]?.inventory_items;
      if (
        matches.length !== 1 ||
        links?.length !== 1 ||
        !links[0]?.inventory_item_id
      )
        throw Error("inventory");
      return {
        inventory_item_id: links[0]!.inventory_item_id,
        location_id: setup.location_id,
        stocked_quantity: Number(row.stock_quantity),
      };
    });
    await createInventoryLevelsWorkflow(s).run({
      input: { inventory_levels: levels },
    });
    await db("merchant_import_item")
      .where({ job_id: job.id, handle: item.handle, state: "running" })
      .update({
        state: "created",
        product_id: productId,
        code: "draft_created",
        finished_at: db.raw("clock_timestamp()"),
      });
    await db("merchant_import_audit").insert({
      job_id: job.id,
      actor_id: job.actor_id,
      event: "draft_created",
      handle: item.handle,
    });
    return { state: "created", product_id: productId };
  } catch {
    await db("merchant_import_item")
      .where({ job_id: job.id, handle: item.handle, state: "running" })
      .update({
        state: dispatched ? "review" : "rejected",
        product_id: productId || null,
        code: dispatched
          ? "uncertain_or_partial_do_not_retry"
          : "catalog_or_setup_changed",
        finished_at: db.raw("clock_timestamp()"),
      });
    await db("merchant_import_audit").insert({
      job_id: job.id,
      actor_id: job.actor_id,
      event: dispatched ? "product_review" : "product_rejected",
      handle: item.handle,
    });
    return { state: dispatched ? "review" : "rejected" };
  }
}
