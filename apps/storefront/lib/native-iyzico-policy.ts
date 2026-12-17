export const nativeIyzicoProviderId = "pp_iyzico_iyzico";
export function nativeIyzicoTestRequested(
  env: Record<string, string | undefined>,
) {
  return (
    env.IYZICO_NATIVE_TEST_CHECKOUT_ENABLED === "true" ||
    env.MERCHANT_TEST_CHECKOUT_ENABLED === "true"
  );
}
export function parseNativeIyzicoSetup(raw: unknown) {
  if (!raw || typeof raw !== "object") return false;
  const value = raw as Record<string, unknown>;
  return (
    value.enabled === true &&
    value.mode === "test" &&
    value.provider_id === nativeIyzicoProviderId
  );
}
export function nativeIyzicoHostedUrl(raw: unknown) {
  if (typeof raw !== "string" || raw.length > 2048)
    throw Error("Invalid iyzico hosted checkout");
  const url = new URL(raw);
  if (
    ![
      "https://sandbox-cpp.iyzipay.com",
      "https://sandbox-api.iyzipay.com",
    ].includes(url.origin) ||
    url.username ||
    url.password ||
    url.hash
  )
    throw Error("Invalid iyzico sandbox destination");
  return url.href;
}
