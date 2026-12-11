// Explicit development-only import of supplied cutouts. Preserves existing gallery images.
import { readFileSync } from "node:fs";
if (process.env.NODE_ENV === "production") throw new Error("Development only");
const api = process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000";
const accounts = JSON.parse(readFileSync(".local/accounts.json", "utf8"));
const auth = await fetch(`${api}/auth/user/emailpass`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(accounts.admin),
}).then((r) => r.json());
if (!auth.token) throw new Error("Staff login failed");
const headers = { authorization: `Bearer ${auth.token}` };
for (const scent of [
  "honey",
  "lavender",
  "aloe-vera",
  "strawberry",
  "musk-charcoal",
  "coffee",
]) {
  const handle = `bubbles-${scent}`;
  const response = await fetch(`${api}/admin/products?handle=${handle}`, {
    headers,
  });
  if (!response.ok) throw new Error("Catalog read failed");
  const product = (await response.json()).products.find(
    (p) => p.handle === handle,
  );
  if (!product) {
    console.log(`SKIP ${handle}: no matching product`);
    continue;
  }
  const filename = `bubbles-cutout-${scent}.webp`;
  let url = product.images?.find((i) => i.url.endsWith(filename))?.url;
  if (!url) {
    const form = new FormData();
    form.append(
      "files",
      new Blob([readFileSync(`apps/storefront/public/bubbles/${scent}.webp`)], {
        type: "image/webp",
      }),
      filename,
    );
    const r = await fetch(`${api}/admin/uploads`, {
      method: "POST",
      headers,
      body: form,
    });
    if (!r.ok) throw new Error("Upload failed");
    url = (await r.json()).files[0].url;
  }
  const images = [
    { url },
    ...(product.images || [])
      .filter((i) => i.url !== url)
      .map((i) => ({ url: i.url })),
  ];
  const r = await fetch(`${api}/admin/products/${product.id}`, {
    method: "POST",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({ thumbnail: url, images }),
  });
  if (!r.ok) throw new Error("Attach failed");
  console.log(`UPDATED ${handle}: supplied cutout primary; gallery preserved`);
}
