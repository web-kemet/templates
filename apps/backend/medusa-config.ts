import { defineConfig, loadEnv } from "@medusajs/framework/utils";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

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
if (process.env.NODE_ENV === "production" && process.env.MEDIA_STORAGE !== "s3")
  throw new Error(
    "Production requires MEDIA_STORAGE=s3 with durable object storage; local uploads are development-only",
  );
module.exports = defineConfig({
  // A separate custom dashboard is planned; do not bundle Medusa's React admin.
  admin: { disable: true },
  modules: [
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
      : []),
    ...(process.env.STRIPE_API_KEY
      ? [
          {
            resolve: "@medusajs/medusa/payment",
            options: {
              providers: [
                {
                  resolve: "@medusajs/payment-stripe",
                  id: "stripe",
                  options: {
                    apiKey: process.env.STRIPE_API_KEY,
                    webhookSecret: required("STRIPE_WEBHOOK_SECRET"),
                  },
                },
              ],
            },
          },
        ]
      : []),
    { resolve: "./src/modules/zatca" },
    { resolve: "./src/modules/blog" },
    ...(process.env.NODE_ENV !== "production"
      ? [
          {
            resolve: "@medusajs/medusa/notification",
            options: {
              providers: [
                {
                  resolve: "./src/modules/dev-notifications",
                  id: "dev-sink",
                  options: { channels: ["email"] },
                },
              ],
            },
          },
        ]
      : []),
  ],
  projectConfig: {
    databaseUrl: required("DATABASE_URL"),
    http: {
      storeCors: required("STORE_CORS"),
      adminCors: required("ADMIN_CORS"),
      authCors: required("AUTH_CORS"),
      jwtSecret: required("JWT_SECRET"),
      cookieSecret: required("COOKIE_SECRET"),
    },
  },
});
