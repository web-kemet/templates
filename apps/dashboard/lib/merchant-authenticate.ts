import "server-only";
import { createHash } from "node:crypto";
import { admin } from "./medusa-admin";
const attempts = new Map<string, { count: number; expires: number }>();
export async function authenticateMerchant(form: FormData) {
  const email = String(form.get("email") || "")
      .trim()
      .toLowerCase(),
    password = String(form.get("password") || "");
  if (
    !/^\S+@\S+\.\S+$/.test(email) ||
    email.length > 254 ||
    !password ||
    password.length > 128
  )
    throw new Error("Invalid credentials");
  const now = Date.now();
  for (const [k, v] of attempts) if (v.expires <= now) attempts.delete(k);
  if (attempts.size >= 10000) throw new Error("Rate limit");
  const key = createHash("sha256").update(email).digest("hex");
  const state = attempts.get(key) || {
    count: 0,
    expires: now + 15 * 60 * 1000,
  };
  state.count++;
  attempts.set(key, state);
  if (state.count > 10) throw new Error("Rate limit");
  const response = await fetch(
    `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}/auth/user/emailpass`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!response.ok) throw new Error("Login failed");
  const { token } = (await response.json()) as { token?: string };
  if (!token) throw new Error("Additional authentication needed");
  await admin("/users/me", undefined, "GET", token);

  return token;
}
