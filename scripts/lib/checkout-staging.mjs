import { isIP } from "node:net";
import { parseEnv } from "node:util";

export const backendKeys = [
  "MERCHANT_TEST_CHECKOUT_ENABLED",
  "PAYMENT_CHECKOUT_STAGE",
  "PAYMENT_CHECKOUT_BRIDGE_SECRET",
  "PAYMENT_REFUND_REQUEST_IP",
  "PAYMENT_STOREFRONT_ORIGIN",
  "MERCHANT_ORDER_OPERATIONS_ENABLED",
  "MERCHANT_MANUAL_DISPATCH_ENABLED",
  "MERCHANT_ORDER_DELIVERY_ENABLED",
  "MERCHANT_PARTIAL_DISPATCH_ENABLED",
  "MERCHANT_CONVENTIONAL_SHIPPING_ENABLED",
  "MERCHANT_ORDER_REVIEW_ENABLED",
  "MERCHANT_ORDER_REFUNDS_ENABLED",
  "MERCHANT_ORDER_REFUND_RECONCILIATION_ENABLED",
  "MERCHANT_RETURNS_ENABLED",
  "MERCHANT_RETURN_RESTOCK_ENABLED",
  "MERCHANT_PARTIAL_REFUND_PREVIEW_ENABLED",
  "MERCHANT_PARTIAL_REFUNDS_ENABLED",
  "ORDER_EMAIL_ENABLED",
  "ORDER_NATIVE_EMAIL_ENABLED",
  "ORDER_EMAIL_START_AT",
  "ORDER_NATIVE_EMAIL_START_AT",
];
export const frontendKeys = [
  "MERCHANT_TEST_CHECKOUT_ENABLED",
  "PAYMENT_CHECKOUT_STAGE",
  "PAYMENT_CHECKOUT_BRIDGE_SECRET",
  "IYZICO_TRUSTED_IP_HEADER",
];
const enabledKeys = [...backendKeys, ...frontendKeys].filter((k) =>
  k.endsWith("_ENABLED"),
);
const defaultFor = (key) =>
  key.endsWith("_ENABLED")
    ? "false"
    : key === "PAYMENT_CHECKOUT_STAGE"
      ? "disabled"
      : "";
const environment = (keys) =>
  Object.fromEntries(keys.map((k) => [k, `\u0024{${k}:-${defaultFor(k)}}`]));
const backendEnv = {
  ...environment(backendKeys),
  PAYMENT_STOREFRONT_ORIGIN: "https://${STOREFRONT_HOST}",
  ORDER_SHIPMENT_EMAIL_ENABLED: "false",
  ORDER_REFUND_EMAIL_ENABLED: "false",
  NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED: "false",
};
export const overlay = {
  services: {
    ...Object.fromEntries(
      [
        "backend",
        "migrate",
        "migrate-fresh",
        "provision",
        "create-first-merchant",
      ].map((service) => [service, { environment: backendEnv }]),
    ),
    storefront: {
      environment: {
        ...environment(frontendKeys),
        STRIPE_NATIVE_TEST_CHECKOUT_ENABLED: "false",
        MOYASAR_NATIVE_TEST_CHECKOUT_ENABLED: "false",
        IYZICO_NATIVE_TEST_CHECKOUT_ENABLED: "false",
        NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED: "false",
      },
    },
    "assess-checkout-upgrade": {
      extends: { file: "compose.cloudpanel.yaml", service: "migrate" },
      profiles: ["tools"],
      environment: backendEnv,
      command: [
        "node",
        "/app/apps/backend/node_modules/@medusajs/cli/cli.js",
        "exec",
        "./src/scripts/assess-conventional-checkout-upgrade.js",
      ],
    },
    "upgrade-checkout-staging": {
      extends: { file: "compose.cloudpanel.yaml", service: "migrate" },
      profiles: ["tools"],
      environment: {
        ...backendEnv,
        CHECKOUT_STAGING_UPGRADE_CONFIRM:
          "${CHECKOUT_STAGING_UPGRADE_CONFIRM:-}",
      },
      command: [
        "node",
        "/app/apps/backend/node_modules/@medusajs/cli/cli.js",
        "exec",
        "./src/scripts/upgrade-conventional-checkout-staging.js",
      ],
    },
    "verify-checkout-staging": {
      extends: { file: "compose.cloudpanel.yaml", service: "migrate" },
      profiles: ["tools"],
      environment: backendEnv,
      command: [
        "node",
        "/app/apps/backend/node_modules/@medusajs/cli/cli.js",
        "exec",
        "./src/scripts/verify-conventional-checkout-staging.js",
      ],
    },
    "install-checkout-staging": {
      extends: { file: "compose.cloudpanel.yaml", service: "migrate" },
      profiles: ["tools"],
      environment: {
        ...backendEnv,
        CHECKOUT_STAGING_INSTALL_CONFIRM:
          "${CHECKOUT_STAGING_INSTALL_CONFIRM:-}",
      },
      command: [
        "node",
        "/app/apps/backend/node_modules/@medusajs/cli/cli.js",
        "exec",
        "./src/scripts/install-conventional-checkout-staging.js",
      ],
    },
  },
};
export function parsePrivateConfiguration(text) {
  // One literal file, no shell sourcing/substitution, multiline ambiguity or Compose interpolation.
  if (Buffer.byteLength(text) > 65536 || /\$/.test(text))
    throw Error("Use a bounded literal env file without dollar interpolation");
  const keys = [
    ...text.matchAll(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/gm),
  ].map((m) => m[1]);
  if (new Set(keys).size !== keys.length)
    throw Error("Duplicate configuration keys are not allowed");
  return parseEnv(text);
}
export function validateCheckoutStaging(env) {
  const issues = [];
  const requireValue = (k, ok) => {
    if (!ok) issues.push(k);
  };
  requireValue(
    "PAYMENT_CHECKOUT_STAGE",
    env.PAYMENT_CHECKOUT_STAGE === "isolated-staging",
  );
  requireValue(
    "MERCHANT_TEST_CHECKOUT_ENABLED",
    env.MERCHANT_TEST_CHECKOUT_ENABLED === "true",
  );
  for (const key of new Set([
    ...enabledKeys,
    "CUSTOMER_LIFECYCLE_EMAIL_ENABLED",
    "BREVO_EVENT_MONITORING_ENABLED",
    "MOYASAR_WEBHOOK_ONBOARDING_ENABLED",
    "CUSTOMER_RETURNS_ENABLED",
    "CUSTOMER_AUTH_EMAIL_ENABLED",
    "MERCHANT_AUTH_EMAIL_ENABLED",
  ]))
    if (env[key] !== undefined && !["true", "false"].includes(env[key]))
      issues.push(key);
  for (const key of ["STOREFRONT_HOST", "DASHBOARD_HOST", "BACKEND_HOST"])
    requireValue(
      key,
      /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(
        env[key] || "",
      ),
    );
  requireValue(
    "distinct hosts",
    new Set([env.STOREFRONT_HOST, env.DASHBOARD_HOST, env.BACKEND_HOST])
      .size === 3,
  );
  for (const key of [
    "PAYMENT_CHECKOUT_BRIDGE_SECRET",
    "JWT_SECRET",
    "COOKIE_SECRET",
    "AUTH_RATE_LIMIT_SECRET",
  ])
    requireValue(key, /^[A-Za-z0-9_-]{43,128}$/.test(env[key] || ""));
  requireValue(
    "independent secrets",
    new Set([
      env.PAYMENT_CHECKOUT_BRIDGE_SECRET,
      env.JWT_SECRET,
      env.COOKIE_SECRET,
      env.AUTH_RATE_LIMIT_SECRET,
    ]).size === 4,
  );
  requireValue(
    "AUTH_RATE_LIMIT_ENABLED",
    env.AUTH_RATE_LIMIT_ENABLED === "true",
  );
  requireValue(
    "IYZICO_TRUSTED_IP_HEADER",
    env.IYZICO_TRUSTED_IP_HEADER === "x-real-ip",
  );
  requireValue(
    "CHECKOUT_STAGING_EDGE_REVIEWED",
    env.CHECKOUT_STAGING_EDGE_REVIEWED === "direct-https-loopback-only",
  );
  requireValue(
    "GATEWAY_SETTINGS_DRAFT_ENABLED",
    env.GATEWAY_SETTINGS_DRAFT_ENABLED === "true",
  );
  requireValue(
    "GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED",
    env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED === "true",
  );
  requireValue(
    "GATEWAY_SETTINGS_OWNER_IDS",
    /^user_[A-Za-z0-9]+$/.test(env.GATEWAY_SETTINGS_OWNER_IDS || ""),
  );
  for (const key of [
    "PAYMENT_INSTALLATION_ID",
    "PAYMENT_CREDENTIAL_ACTIVE_KEY_ID",
  ])
    requireValue(key, /^[A-Za-z0-9_-]{1,100}$/.test(env[key] || ""));
  try {
    const keys = JSON.parse(env.PAYMENT_CREDENTIAL_KEYS || "");
    if (
      !keys ||
      Array.isArray(keys) ||
      typeof keys !== "object" ||
      Object.keys(keys).length < 1 ||
      Object.keys(keys).length > 10 ||
      !keys[env.PAYMENT_CREDENTIAL_ACTIVE_KEY_ID]
    )
      throw Error();
    const values = Object.values(keys);
    if (new Set(values).size !== values.length) throw Error();
    for (const [name, value] of Object.entries(keys)) {
      if (
        !/^[A-Za-z0-9_-]{1,100}$/.test(name) ||
        typeof value !== "string" ||
        !/^[A-Za-z0-9+/]{43}=$/.test(value) ||
        Buffer.from(value, "base64").toString("base64") !== value
      )
        throw Error();
      const bytes = Buffer.from(value, "base64");
      if (
        Object.entries(env).some(
          ([key, secret]) =>
            key !== "PAYMENT_CREDENTIAL_KEYS" &&
            secret &&
            [
              value,
              bytes.toString("hex"),
              bytes.toString("base64url"),
            ].includes(secret),
        )
      )
        throw Error();
    }
  } catch {
    issues.push("PAYMENT_CREDENTIAL_KEYS");
  }
  if (env.PAYMENT_REFUND_REQUEST_IP)
    requireValue(
      "PAYMENT_REFUND_REQUEST_IP",
      !!isIP(env.PAYMENT_REFUND_REQUEST_IP),
    );
  for (const [key, value] of Object.entries(env)) {
    if (
      (key.startsWith("NOWPAYMENTS_") && value && value !== "false") ||
      (/^((STRIPE|MOYASAR|IYZICO)_(API_KEY|SECRET_KEY|WEBHOOK_SECRET|BINDING_SECRET|PUBLISHABLE_KEY)|.*_NATIVE_TEST_CHECKOUT_ENABLED)$/.test(
        key,
      ) &&
        value &&
        value !== "false")
    )
      issues.push(key);
  }
  for (const key of [
    "ORDER_SHIPMENT_EMAIL_ENABLED",
    "ORDER_REFUND_EMAIL_ENABLED",
  ])
    if (env[key] && env[key] !== "false") issues.push(key);
  const operations = backendKeys.filter(
    (k) => k.startsWith("MERCHANT_") && k !== "MERCHANT_TEST_CHECKOUT_ENABLED",
  );
  if (operations.some((k) => env[k] === "true"))
    requireValue(
      "MERCHANT_ORDER_OPERATIONS_ENABLED",
      env.MERCHANT_ORDER_OPERATIONS_ENABLED === "true",
    );
  const prerequisites = {
    CUSTOMER_RETURNS_ENABLED: [
      "MERCHANT_RETURNS_ENABLED",
      "MERCHANT_ORDER_OPERATIONS_ENABLED",
    ],
    MERCHANT_ORDER_REFUND_RECONCILIATION_ENABLED: [
      "MERCHANT_ORDER_REFUNDS_ENABLED",
    ],
    MERCHANT_PARTIAL_REFUND_PREVIEW_ENABLED: ["MERCHANT_RETURNS_ENABLED"],
    MERCHANT_CONVENTIONAL_SHIPPING_ENABLED: [
      "MERCHANT_PARTIAL_DISPATCH_ENABLED",
      "MERCHANT_MANUAL_DISPATCH_ENABLED",
    ],
    MERCHANT_RETURN_RESTOCK_ENABLED: ["MERCHANT_RETURNS_ENABLED"],
    MERCHANT_PARTIAL_REFUNDS_ENABLED: [
      "MERCHANT_RETURNS_ENABLED",
      "MERCHANT_PARTIAL_REFUND_PREVIEW_ENABLED",
    ],
    ORDER_NATIVE_EMAIL_ENABLED: ["ORDER_EMAIL_ENABLED"],
    ORDER_EMAIL_ENABLED: ["ORDER_NATIVE_EMAIL_ENABLED"],
  };
  for (const [key, required] of Object.entries(prerequisites))
    if (env[key] === "true")
      for (const k of required) requireValue(k, env[k] === "true");
  const mail = [
    "ORDER_EMAIL_ENABLED",
    "CUSTOMER_LIFECYCLE_EMAIL_ENABLED",
    "CUSTOMER_AUTH_EMAIL_ENABLED",
    "MERCHANT_AUTH_EMAIL_ENABLED",
  ].some((k) => env[k] === "true");
  if (mail) {
    requireValue(
      "MERCHANT_EMAIL_PROVIDER",
      env.MERCHANT_EMAIL_PROVIDER === "brevo",
    );
    requireValue(
      "BREVO_API_KEY",
      !!env.BREVO_API_KEY && !/[\r\n]/.test(env.BREVO_API_KEY),
    );
    requireValue(
      "MERCHANT_EMAIL_FROM",
      /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(env.MERCHANT_EMAIL_FROM || ""),
    );
    requireValue(
      "BREVO_EVENT_MONITORING_ENABLED",
      env.BREVO_EVENT_MONITORING_ENABLED === "true",
    );
  }
  if (env.BREVO_EVENT_MONITORING_ENABLED === "true") {
    requireValue(
      "MERCHANT_EMAIL_PROVIDER",
      env.MERCHANT_EMAIL_PROVIDER === "brevo",
    );
    requireValue(
      "BREVO_EVENT_WEBHOOK_TOKEN",
      /^[A-Za-z0-9_-]{43,128}$/.test(env.BREVO_EVENT_WEBHOOK_TOKEN || ""),
    );
  }
  for (const [flag, cutoff] of [
    ["ORDER_EMAIL_ENABLED", "ORDER_EMAIL_START_AT"],
    ["ORDER_NATIVE_EMAIL_ENABLED", "ORDER_NATIVE_EMAIL_START_AT"],
    ["CUSTOMER_LIFECYCLE_EMAIL_ENABLED", "CUSTOMER_LIFECYCLE_EMAIL_START_AT"],
  ])
    if (env[flag] === "true") {
      const value = env[cutoff] || "";
      requireValue(
        cutoff,
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) &&
          Number.isFinite(Date.parse(value)) &&
          new Date(value).toISOString() === value,
      );
      requireValue(
        "ORDER_EMAIL_STORE_NAME",
        !!env.ORDER_EMAIL_STORE_NAME?.trim() &&
          env.ORDER_EMAIL_STORE_NAME.length <= 160 &&
          !/[\x00-\x1f]/.test(env.ORDER_EMAIL_STORE_NAME),
      );
    }
  requireValue(
    "COMPOSE_PROJECT_NAME",
    /^[a-z][a-z0-9_-]{2,62}$/.test(env.COMPOSE_PROJECT_NAME || ""),
  );
  requireValue(
    "APP_IMAGE_TAG",
    /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/.test(env.APP_IMAGE_TAG || "") &&
      !["latest", "staging"].includes(env.APP_IMAGE_TAG),
  );
  return [...new Set(issues)];
}
