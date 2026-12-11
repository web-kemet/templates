// Configure fresh local frontends after migrations, seed, account setup and API startup.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, "..");
process.loadEnvFile(resolve(root, "apps/backend/.env"));
if (process.env.NODE_ENV === "production")
  throw new Error("Local development only");
if (
  !["localhost", "127.0.0.1", "[::1]"].includes(
    new URL(process.env.DATABASE_URL).hostname,
  )
)
  throw new Error("Refusing non-local database configuration");
const accounts = JSON.parse(
  readFileSync(resolve(root, ".local/accounts.json"), "utf8"),
);
const api = "http://127.0.0.1:9000";
const login = await fetch(`${api}/auth/user/emailpass`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(accounts.admin),
});
if (!login.ok)
  throw new Error(
    "Local staff login failed. Run pnpm dev:accounts against this database first.",
  );
const { token } = await login.json();
if (!token) throw new Error("Staff token missing");
const response = await fetch(`${api}/admin/api-keys?type=publishable`, {
  headers: { authorization: `Bearer ${token}` },
});
if (!response.ok) throw new Error("Publishable key lookup failed");
const key = (await response.json()).api_keys.find(
  (k) => k.title === "bubbles development",
);
if (!key?.token)
  throw new Error("Seeded publishable key missing. Run the development seed.");
const files = {
  "apps/storefront/.env.local": `MEDUSA_BACKEND_URL=${api}\nMEDUSA_PUBLISHABLE_KEY=${key.token}\nSTOREFRONT_SECURE_COOKIES=false\n`,
  "apps/dashboard/.env.local": `MEDUSA_BACKEND_URL=${api}\nMERCHANT_SECURE_COOKIES=false\nMERCHANT_EMBEDDED_PREVIEW=false\nMERCHANT_AUTH_DIAGNOSTICS=false\n`,
};
for (const [relative, content] of Object.entries(files)) {
  const path = resolve(root, relative);
  if (existsSync(path)) {
    console.log(
      `Preserved existing ${relative}; check its local configuration manually.`,
    );
    continue;
  }
  writeFileSync(path, content, { mode: 0o600, flag: "wx" });
  console.log(`Created ${relative} (values not printed).`);
}
console.log(
  "Use http://localhost:3000 and http://localhost:3001 in your Windows browser. Restart frontend processes after env changes.",
);
