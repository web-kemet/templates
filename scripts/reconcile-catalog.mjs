// Explicit local-only operation. Preview by default; --apply opts into writes.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { catalogPlan, realProducts } from "./catalog-plan.mjs";
const root = resolve(import.meta.dirname, "..");
process.loadEnvFile(resolve(root, "apps/backend/.env"));
if (
  process.env.NODE_ENV === "production" ||
  !["localhost", "127.0.0.1", "[::1]"].includes(
    new URL(process.env.DATABASE_URL).hostname,
  )
)
  throw Error("Local development database only");
if (process.argv.slice(2).some((a) => a !== "--apply"))
  throw Error("Usage: node scripts/reconcile-catalog.mjs [--apply]");
const apply = process.argv.includes("--apply");
const accounts = JSON.parse(
  readFileSync(resolve(root, ".local/accounts.json"), "utf8"),
);
const api = "http://127.0.0.1:9000";
const login = await fetch(api + "/auth/user/emailpass", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(accounts.admin),
});
if (!login.ok) throw Error("Local staff login failed");
const { token } = await login.json();
if (!token) throw Error("Staff token missing");
async function request(path, body, method) {
  const response = await fetch(api + "/admin" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok)
    throw Error(
      `Catalog operation failed (${response.status}): ${path.split("?")[0]}`,
    );
  return response.json();
}
const products = [];
for (let offset = 0; ; offset += 100) {
  const result = await request(`/products?limit=100&offset=${offset}`);
  products.push(...result.products);
  if (products.length >= result.count || !result.products.length) break;
}
const plan = catalogPlan(products);
console.log(
  JSON.stringify(
    {
      mode: apply ? "apply" : "preview",
      preserve: plan.preserve.map((p) => p.handle),
      createDrafts: plan.create.map((p) => p.handle),
      withdrawDemoProducts: plan.withdraw.map((p) => p.handle),
      untouched: plan.untouched.map((p) => p.handle),
    },
    null,
    2,
  ),
);
if (!apply) {
  console.log(
    "No data changed. Review, then run pnpm catalog:reconcile --apply.",
  );
  process.exit(0);
}
const channel = (
  await request("/sales-channels?limit=100")
).sales_channels.find((c) => c.name === "bubbles storefront");
const profile = (
  await request("/shipping-profiles?limit=100")
).shipping_profiles.find((p) => p.type === "default");
if (!channel || !profile)
  throw Error(
    "Seeded storefront channel and default shipping profile are required",
  );
const dir = resolve(root, ".local/catalog-reconciliation");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const file = resolve(
  dir,
  `${new Date().toISOString().replaceAll(":", "-")}.json`,
);
const journal = {
  version: 1,
  startedAt: new Date().toISOString(),
  withdrawals: plan.withdraw.map((p) => ({
    id: p.id,
    handle: p.handle,
    status: p.status,
    metadata: p.metadata,
    updated_at: p.updated_at,
  })),
  created: [],
  completed: false,
};
const save = () =>
  writeFileSync(file, JSON.stringify(journal, null, 2) + "\n", { mode: 0o600 });
save();
// Deliberately no inferred sizes/prices/stock. Missing products start unpurchasable.
for (const definition of plan.create) {
  const { products: current } = await request(
    `/products?handle=${encodeURIComponent(definition.handle)}`,
  );
  if (current.length)
    throw Error("Catalog changed during reconciliation; rerun preview");
  const { product } = await request("/products", {
    title: `صابون ${definition.ar}`,
    handle: definition.handle,
    status: "draft",
    shipping_profile_id: profile.id,
    sales_channels: [{ id: channel.id }],
    metadata: {
      brand: "bubbles",
      title_ar: `صابون ${definition.ar}`,
      title_en: `${definition.en} soap`,
      bubbles_catalog_created: true,
      media_pending: true,
    },
    options: [{ title: "Option / الخيار", values: ["Standard / قياسي"] }],
    variants: [
      {
        title: "Standard / قياسي",
        sku: `BUB-${definition.media.toUpperCase()}-STANDARD`,
        manage_inventory: true,
        options: { "Option / الخيار": "Standard / قياسي" },
        prices: [],
      },
    ],
  });
  journal.created.push({ id: product.id, handle: product.handle });
  save();
}
// Attach supplied media only to empty records created by this tool, never replace merchant media.
for (const definition of realProducts) {
  const { products: matches } = await request(
    `/products?handle=${encodeURIComponent(definition.handle)}`,
  );
  const product = matches[0];
  if (
    !product?.metadata?.bubbles_catalog_created ||
    product.thumbnail ||
    product.images?.length
  )
    continue;
  const form = new FormData();
  form.append(
    "files",
    new Blob(
      [
        readFileSync(
          resolve(
            root,
            `apps/storefront/public/bubbles/${definition.media}.webp`,
          ),
        ),
      ],
      { type: "image/webp" },
    ),
    `bubbles-${definition.media}.webp`,
  );
  const response = await fetch(api + "/admin/uploads", {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok)
    throw Error("Media upload failed; drafts and recovery record retained");
  const url = (await response.json()).files?.[0]?.url;
  if (typeof url !== "string" || !/^https?:\/\//.test(url))
    throw Error("Invalid upload response");
  await request(`/products/${product.id}`, {
    images: [{ url }],
    thumbnail: url,
    metadata: { ...product.metadata, media_pending: false },
  });
}
for (const product of plan.withdraw) {
  const { product: current } = await request(`/products/${product.id}`);
  if (current.updated_at !== product.updated_at)
    throw Error("Product changed during reconciliation; rerun preview");
  // Medusa has no archived product status. Draft withdraws it without deleting history.
  await request(`/products/${product.id}`, {
    status: "draft",
    metadata: { ...current.metadata, bubbles_catalog_withdrawn: true },
  });
}
journal.completed = true;
save();
console.log(
  `Reconciliation finished. Recovery record: ${file}. Existing real-product fields, prices, stock and media were not changed. New products remain drafts pending merchant review.`,
);
