/** Deployment reference only; never enables live credentials or consumes merchant drafts. */
export function nativeMoyasarTestConfiguration(
  env: NodeJS.ProcessEnv = process.env,
) {
  const flag = env.MOYASAR_NATIVE_TEST_CHECKOUT_ENABLED;
  if (flag && !["true", "false"].includes(flag))
    throw Error("Invalid native Moyasar test flag");
  if (flag !== "true") return { enabled: false as const };
  if (
    !/^sk_test_[A-Za-z0-9_-]+$/.test(env.MOYASAR_SECRET_KEY || "") ||
    !/^pk_test_[A-Za-z0-9_-]+$/.test(env.MOYASAR_PUBLISHABLE_KEY || "") ||
    (env.MOYASAR_BINDING_SECRET || "").length < 32 ||
    (env.MOYASAR_WEBHOOK_SECRET || "").length < 16 ||
    new Set([
      env.MOYASAR_SECRET_KEY,
      env.MOYASAR_BINDING_SECRET,
      env.MOYASAR_WEBHOOK_SECRET,
    ]).size !== 3
  )
    throw Error("Native Moyasar requires independent test credentials");
  let callback: URL;
  try {
    callback = new URL(env.MOYASAR_CALLBACK_URL || "");
    if (
      callback.protocol !== "https:" ||
      callback.username ||
      callback.password ||
      callback.hash ||
      callback.search ||
      !/^\/(en|ar)\/moyasar-return$/.test(callback.pathname)
    )
      throw Error();
  } catch {
    throw Error("Fixed native Moyasar HTTPS return URL required");
  }
  return {
    enabled: true as const,
    mode: "test" as const,
    provider_id: "pp_moyasar_moyasar" as const,
    publishable_key: env.MOYASAR_PUBLISHABLE_KEY!,
    callback_url: callback.href,
  };
}
