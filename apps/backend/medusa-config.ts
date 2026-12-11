import { defineConfig, loadEnv } from "@medusajs/framework/utils"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

module.exports = defineConfig({
  // A separate custom dashboard is planned; do not bundle Medusa's React admin.
  admin: { disable: true },
  modules: [
    ...(process.env.STRIPE_API_KEY ? [{
      resolve: "@medusajs/medusa/payment",
      options: { providers: [{ resolve: "@medusajs/payment-stripe", id: "stripe", options: {
        apiKey: process.env.STRIPE_API_KEY,
        webhookSecret: required("STRIPE_WEBHOOK_SECRET"),
      } }] },
    }] : []),
    { resolve: "./src/modules/zatca" },
    ...(process.env.NODE_ENV !== "production" ? [{
      resolve: "@medusajs/medusa/notification",
      options: { providers: [{ resolve: "./src/modules/dev-notifications", id: "dev-sink", options: { channels: ["email"] } }] },
    }] : []),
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
})
