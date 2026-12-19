import { merchantEmail } from "./email-address";
export type EmailProvider = "brevo" | "sendgrid";
/** Exactly one deployment-selected provider. Never guess/fall back to another account on failure. */
export function emailProviderConfiguration(
  env: NodeJS.ProcessEnv = process.env,
): { provider: EmailProvider; key: string; from: string } {
  const provider = env.MERCHANT_EMAIL_PROVIDER || "brevo";
  if (provider !== "brevo" && provider !== "sendgrid")
    throw Error("Unsupported email provider");
  const key =
    (provider === "brevo" ? env.BREVO_API_KEY : env.SENDGRID_API_KEY) || "";
  if (!key || key.length > 4096 || /[\r\n]/.test(key))
    throw Error("Invalid email provider configuration");
  return {
    provider,
    key,
    from: merchantEmail(env.MERCHANT_EMAIL_FROM || "no-reply@webkmt.com"),
  };
}
export function notificationModuleConfiguration(
  env: NodeJS.ProcessEnv = process.env,
) {
  const active =
    env.ORDER_EMAIL_ENABLED === "true" ||
    env.MERCHANT_AUTH_EMAIL_ENABLED === "true" ||
    env.CUSTOMER_AUTH_EMAIL_ENABLED === "true" ||
    env.CUSTOMER_LIFECYCLE_EMAIL_ENABLED === "true";
  if (active) {
    const config = emailProviderConfiguration(env);
    return [
      {
        resolve: "@medusajs/medusa/notification",
        options: {
          providers: [
            {
              resolve: `./src/modules/${config.provider}-notifications`,
              id: config.provider,
              options: {
                channels: ["email"],
                apiKey: config.key,
                from: config.from,
              },
            },
          ],
        },
      },
    ];
  }
  return env.NODE_ENV === "production"
    ? []
    : [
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
      ];
}
