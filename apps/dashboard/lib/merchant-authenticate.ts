import "server-only";
import { merchantLoginFlow } from "./merchant-login-flow";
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
  const mfa = form.get("mfa_code") ?? "";
  if (typeof mfa !== "string") throw new Error("Login failed");
  const token = await merchantLoginFlow(
    process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000",
    email,
    password,
    mfa,
  );
  await admin("/users/me", undefined, "GET", token);

  return token;
}
