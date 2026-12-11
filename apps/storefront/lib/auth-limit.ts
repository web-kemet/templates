import "server-only";
import { createHash } from "node:crypto";
// Development/single-process guard, not a substitute for shared deployment rate limits.
const attempts = new Map<string, { count: number; expires: number }>();
export function allowAuthAttempt(operation: string, email: string) {
  const now = Date.now();
  for (const [key, value] of attempts)
    if (value.expires <= now) attempts.delete(key);
  if (attempts.size >= 10000) return false;
  const key = createHash("sha256")
    .update(`${operation}:${email.toLowerCase()}`)
    .digest("hex");
  const state = attempts.get(key) || {
    count: 0,
    expires: now + 15 * 60 * 1000,
  };
  state.count++;
  attempts.set(key, state);
  return state.count <= (operation === "register" ? 5 : 10);
}
