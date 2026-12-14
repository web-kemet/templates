import {
  nowpaymentsSecretFields,
  nowpaymentsConfigurationAudit,
} from "../integrations/nowpayments/configuration";
/** Read-only installation inventory. Never returns credential values or asserts eligibility. */
const providers = [
  {
    id: "nowpayments",
    name: "NOWPayments",
    implementation: "development_adapter",
    required: nowpaymentsSecretFields,
  },
  {
    id: "stripe",
    name: "Stripe",
    implementation: "native_scaffold",
    required: ["STRIPE_API_KEY", "STRIPE_WEBHOOK_SECRET"],
  },
  {
    id: "moyasar",
    name: "Moyasar",
    implementation: "development_adapter",
    required: ["MOYASAR_SECRET_KEY"],
  },
  {
    id: "tabby",
    name: "Tabby",
    implementation: "planned",
    required: ["TABBY_SECRET_KEY"],
  },
  {
    id: "tamara",
    name: "Tamara",
    implementation: "planned",
    required: ["TAMARA_API_TOKEN"],
  },
  {
    id: "iyzico",
    name: "iyzico",
    implementation: "planned",
    required: ["IYZICO_API_KEY", "IYZICO_SECRET_KEY"],
  },
  {
    id: "paytr",
    name: "PayTR",
    implementation: "planned",
    required: [
      "PAYTR_MERCHANT_ID",
      "PAYTR_MERCHANT_KEY",
      "PAYTR_MERCHANT_SALT",
    ],
  },
] as const;

export function paymentSetup(env: NodeJS.ProcessEnv = process.env) {
  return {
    schema_version: 2,
    nowpayments_configuration: nowpaymentsConfigurationAudit(env),
    read_only: true,
    // Intentionally no "ready" flag: credential presence is not a functional test.
    providers: providers.map((provider) => ({
      id: provider.id,
      name: provider.name,
      implementation: provider.implementation,
      credentials: provider.required.map((name) => ({
        name,
        present: Boolean(env[name]?.trim()),
      })),
      verification: "pending" as const,
    })),
    methods: ["Apple Pay", "mada", "STC Pay"],
    zatca: { implementation: "persistence_scaffold", verification: "pending" },
  };
}
