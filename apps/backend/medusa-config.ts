import { moyasarOnboardingInstalled } from "./src/lib/payment-connection/moyasar-onboarding";
import { authAbuseConfiguration } from "./src/lib/auth-abuse";
import { lifecycleEmailConfiguration } from "./src/lib/customer-lifecycle-email";
import { customerEmailConfiguration } from "./src/lib/customer-email/configuration";
import { notificationModuleConfiguration } from "./src/lib/email-provider-configuration";
import {
  nativeEmailConfiguration,
  refundEmailConfiguration,
  shipmentEmailConfiguration,
  orderEmailConfiguration,
} from "./src/lib/order-email/configuration";
import { nowpaymentsMerchantInstallation } from "./src/lib/payment-connection/nowpayments-activation";
import { merchantCheckoutInstallation } from "./src/lib/payment-connection/merchant-checkout";
import { nativeIyzicoTestConfiguration } from "./src/lib/native-iyzico-configuration";
import { nativeMoyasarTestConfiguration } from "./src/lib/native-moyasar-configuration";
import { nativeStripeTestConfiguration } from "./src/lib/native-stripe-configuration";
import { connectionDashboardOrigin } from "./src/lib/payment-connection/write-request";
import { vaultConfiguration } from "./src/lib/payment-connection/vault";
import { connectionOwnerIds } from "./src/lib/payment-connection/access";
import { merchantEmailConfiguration } from "./src/lib/merchant-email/configuration";
import { paymentModuleConfiguration } from "./src/lib/payment-module-configuration";
import { assertNowpaymentsReleaseConfiguration } from "./src/integrations/nowpayments/configuration";
import { defineConfig, loadEnv } from "@medusajs/framework/utils";

loadEnv(process.env.NODE_ENV || "development", process.cwd());
authAbuseConfiguration();
moyasarOnboardingInstalled();
assertNowpaymentsReleaseConfiguration();
orderEmailConfiguration();
shipmentEmailConfiguration();
nativeEmailConfiguration();
refundEmailConfiguration();
if (
  process.env.NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED &&
  !["true", "false"].includes(process.env.NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED)
)
  throw Error("Invalid merchant crypto checkout flag");
if (process.env.NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED === "true")
  nowpaymentsMerchantInstallation();
nativeStripeTestConfiguration();
nativeMoyasarTestConfiguration();
nativeIyzicoTestConfiguration();
if (process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true")
  merchantCheckoutInstallation();
if (
  process.env.GATEWAY_SETTINGS_DRAFT_ENABLED &&
  !["true", "false"].includes(process.env.GATEWAY_SETTINGS_DRAFT_ENABLED)
)
  throw Error("Invalid gateway draft flag");
if (
  process.env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED &&
  !["true", "false"].includes(
    process.env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED,
  )
)
  throw Error("Invalid gateway probe flag");
if (
  process.env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED === "true" &&
  process.env.GATEWAY_SETTINGS_DRAFT_ENABLED !== "true"
)
  throw Error("Gateway probe requires draft setup");
if (process.env.GATEWAY_SETTINGS_DRAFT_ENABLED === "true") {
  vaultConfiguration();
  connectionOwnerIds();
  connectionDashboardOrigin();
}

if (
  process.env.MERCHANT_AUTH_EMAIL_ENABLED &&
  !["true", "false"].includes(process.env.MERCHANT_AUTH_EMAIL_ENABLED)
)
  throw Error("Invalid merchant email activation flag");
if (
  process.env.MERCHANT_AUTH_SECURITY_ENABLED &&
  !["true", "false"].includes(process.env.MERCHANT_AUTH_SECURITY_ENABLED)
)
  throw Error("Invalid merchant auth security flag");
if (process.env.MERCHANT_AUTH_EMAIL_ENABLED === "true")
  merchantEmailConfiguration();

for (const key of [
  "CUSTOMER_AUTH_EMAIL_ENABLED",
  "CUSTOMER_AUTH_SECURITY_ENABLED",
]) {
  if (process.env[key] && !["true", "false"].includes(process.env[key]!))
    throw Error("Invalid customer auth flag");
}
if (process.env.CUSTOMER_AUTH_EMAIL_ENABLED === "true")
  customerEmailConfiguration();

lifecycleEmailConfiguration();

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

if (
  process.env.MEDIA_STORAGE &&
  !["local", "s3"].includes(process.env.MEDIA_STORAGE)
)
  throw new Error("Unsupported MEDIA_STORAGE");
if (process.env.MEDIA_STORAGE === "s3") {
  const url = new URL(required("S3_FILE_URL"));
  if (url.protocol !== "https:" || url.username || url.password)
    throw new Error("S3_FILE_URL must be a public HTTPS URL");
}
if (
  process.env.NODE_ENV === "production" &&
  process.env.MEDIA_STORAGE !== "s3"
) {
  if (
    process.env.MEDIA_STORAGE !== "local" ||
    process.env.LOCAL_MEDIA_PERSISTENT !== "true"
  )
    throw new Error(
      "Local deployment requires MEDIA_STORAGE=local and LOCAL_MEDIA_PERSISTENT=true with a persistent static volume",
    );
  const url = new URL(required("LOCAL_MEDIA_URL"));
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    !url.pathname.endsWith("/static")
  )
    throw new Error("LOCAL_MEDIA_URL must be an HTTPS URL ending in /static");
}
module.exports = defineConfig({
  // A separate custom dashboard is planned; do not bundle Medusa's React admin.
  admin: { disable: true },
  modules: [
    ...(process.env.REDIS_URL
      ? [
          {
            resolve: "@medusajs/medusa/cache-redis",
            options: { redisUrl: process.env.REDIS_URL },
          },
          {
            resolve: "@medusajs/medusa/event-bus-redis",
            options: { redisUrl: process.env.REDIS_URL },
          },
          {
            resolve: "@medusajs/medusa/locking",
            options: {
              providers: [
                {
                  resolve: "@medusajs/medusa/locking-redis",
                  id: "redis",
                  is_default: true,
                  options: { redisUrl: process.env.REDIS_URL },
                },
              ],
            },
          },
        ]
      : []),
    ...(process.env.MEDIA_STORAGE === "s3"
      ? [
          {
            resolve: "@medusajs/medusa/file",
            options: {
              providers: [
                {
                  resolve: "@medusajs/medusa/file-s3",
                  id: "s3",
                  options: {
                    file_url: required("S3_FILE_URL"),
                    bucket: required("S3_BUCKET"),
                    region: required("S3_REGION"),
                    access_key_id: required("S3_ACCESS_KEY_ID"),
                    secret_access_key: required("S3_SECRET_ACCESS_KEY"),
                    endpoint: process.env.S3_ENDPOINT,
                    additional_client_config: {
                      forcePathStyle:
                        process.env.S3_FORCE_PATH_STYLE === "true",
                    },
                    acl: false,
                  },
                },
              ],
            },
          },
        ]
      : process.env.MEDIA_STORAGE === "local"
        ? [
            {
              resolve: "@medusajs/medusa/file",
              options: {
                providers: [
                  {
                    resolve: "@medusajs/medusa/file-local",
                    id: "local",
                    options: {
                      backend_url:
                        process.env.LOCAL_MEDIA_URL ||
                        "http://localhost:9000/static",
                      upload_dir: "static",
                      private_upload_dir: "private-uploads",
                    },
                  },
                ],
              },
            },
          ]
        : []),
    ...paymentModuleConfiguration(),
    { resolve: "./src/modules/zatca" },
    { resolve: "./src/modules/blog" },
    { resolve: "./src/modules/merchant-security" },
    { resolve: "./src/modules/gateway-settings" },
    { resolve: "./src/modules/payment-ledger" },
    ...notificationModuleConfiguration(),
  ],
  projectConfig: {
    databaseUrl: required("DATABASE_URL"),
    redisUrl: process.env.REDIS_URL,
    // Single shared server/worker for the initial small installation. Splitting
    // workers requires separate deployment and concurrency acceptance.
    workerMode: "shared",
    http: {
      storeCors: required("STORE_CORS"),
      adminCors: required("ADMIN_CORS"),
      authCors: required("AUTH_CORS"),
      jwtSecret: required("JWT_SECRET"),
      cookieSecret: required("COOKIE_SECRET"),
    },
  },
});
