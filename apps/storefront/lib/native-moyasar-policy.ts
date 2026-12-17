import type { NativeSession } from "./native-checkout-session";
export const nativeMoyasarProviderId = "pp_moyasar_moyasar";
export function nativeMoyasarTestRequested(
  env: Record<string, string | undefined>,
) {
  return (
    env.MOYASAR_NATIVE_TEST_CHECKOUT_ENABLED === "true" ||
    env.MERCHANT_TEST_CHECKOUT_ENABLED === "true"
  );
}
export function parseNativeMoyasarSetup(raw: unknown) {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  if (
    v.enabled !== true ||
    v.mode !== "test" ||
    v.provider_id !== nativeMoyasarProviderId ||
    typeof v.publishable_key !== "string" ||
    !/^pk_test_[A-Za-z0-9_-]+$/.test(v.publishable_key) ||
    typeof v.callback_url !== "string"
  )
    return null;
  try {
    const url = new URL(v.callback_url);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !/^\/(en|ar)\/moyasar-return$/.test(url.pathname)
    )
      return null;
  } catch {
    return null;
  }
  return { publishableKey: v.publishable_key, callbackUrl: v.callback_url };
}
export type MoyasarFormSession = {
  intent_id: string;
  client_secret: string;
  payment_id: string;
  amount: number;
  currency: string;
  description: string;
  callback_url: string;
  publishable_api_key: string;
  methods: ("creditcard" | "stcpay")[];
  manual: boolean;
  metadata: { medusa_session_id: string };
};
export function nativeMoyasarFormSession(
  session: NativeSession,
  total: number,
  currency: string,
  setup: NonNullable<ReturnType<typeof parseNativeMoyasarSetup>>,
): MoyasarFormSession | null {
  const data = session?.data;
  const digits: Record<string, number> = {
    sar: 2,
    aed: 2,
    bhd: 3,
    kwd: 3,
    qar: 2,
    usd: 2,
  };
  const precision = digits[currency];
  if (precision === undefined) return null;
  const match = /^(0|[1-9][0-9]{0,12})(?:\.([0-9]+))?$/.exec(String(total));
  if (!match || (match[2] || "").length > precision) return null;
  const minor = Number(
    BigInt(match[1]) * 10n ** BigInt(precision) +
      BigInt((match[2] || "").padEnd(precision, "0")),
  );
  if (
    !session ||
    session.provider_id !== nativeMoyasarProviderId ||
    session.status !== "pending" ||
    !/^payses_[A-Za-z0-9]+$/.test(session.id) ||
    session.amount !== total ||
    session.currency_code !== currency ||
    !Number.isSafeInteger(minor) ||
    minor <= 0 ||
    (precision === 3 && minor % 10 !== 0) ||
    !data ||
    data.session_id !== session.id ||
    data.amount !== minor ||
    data.currency !== currency.toUpperCase() ||
    typeof data.intent_id !== "string" ||
    !/^[A-Za-z0-9_-]{1,160}$/.test(data.intent_id) ||
    typeof data.payment_id !== "string" ||
    !/^[a-f0-9-]{36}$/.test(data.payment_id) ||
    typeof data.client_secret !== "string" ||
    !/^[A-Za-z0-9_+/.=-]{8,512}$/.test(data.client_secret) ||
    data.publishable_api_key !== setup.publishableKey ||
    data.callback_url !== setup.callbackUrl ||
    data.manual !== true ||
    !Array.isArray(data.methods) ||
    !data.methods.length ||
    data.methods.some((method) => !["creditcard", "stcpay"].includes(method)) ||
    typeof data.expires_at !== "string" ||
    !Number.isFinite(Date.parse(data.expires_at)) ||
    Date.parse(data.expires_at) <= Date.now()
  )
    return null;
  return {
    intent_id: data.intent_id,
    payment_id: data.payment_id,
    client_secret: data.client_secret,
    amount: minor,
    currency: currency.toUpperCase(),
    description: "Store test payment",
    callback_url: setup.callbackUrl,
    publishable_api_key: setup.publishableKey,
    methods: [...data.methods] as ("creditcard" | "stcpay")[],
    manual: true,
    metadata: { medusa_session_id: session.id },
  };
}
