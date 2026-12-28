import { customerProfileHttp } from "../lib/customer-profile-http";
import { privateHttp, closedRawOrder, closedMerchantAdministration } from "../lib/private-http";
import {
  authAbuseMiddleware,
  registrationAbuseMiddleware,
} from "../lib/auth-abuse";
import { customerSessionFence } from "../lib/customer-email/session-fence";
import { merchantSessionFence } from "../lib/merchant-email/session-fence";
import { merchantNativeResetGuard } from "../lib/merchant-email/native-guard";
import { checkoutAdminWriteMiddleware } from "../lib/checkout-admin-write";
import { checkoutWriteMiddleware } from "../lib/checkout-write-middleware";
import {
  type MedusaRequest,
  authenticate,
  defineMiddlewares,
} from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { deliveryCoverage } from "../lib/delivery-coverage";

export default defineMiddlewares({
  routes: [
    {matcher:"/admin/saudi-production",method:"POST",bodyParser:{sizeLimit:"128kb"}},
    // Private route responses must not depend on email/security rollout flags.
    // The edge policy also covers Medusa global-auth refusals, which precede us.
    ...[
      "/admin/*",
      "/auth/*",
      "/store/customers",
      "/store/customers/*",
      "/store/customer-security",
      "/store/customer-password",
      "/store/customer-registration",
      "/store/customer-orders/*",
      "/store/orders", "/store/orders/*",
      "/store/carts",
      "/store/carts/*",
      "/store/payment-collections/*",
      "/store/merchant-checkout/*",
      "/store/iyzico-checkout/*",
      "/store/nowpayments/*",
      "/integrations/customer-auth",
      "/integrations/merchant-auth/*",
    ].map((matcher) => ({ matcher, middlewares: [privateHttp] })),
    { matcher: "/auth/user/emailpass/register", method: "POST", middlewares: [closedMerchantAdministration] },
    { matcher: "/admin/invites", middlewares: [closedMerchantAdministration] },
    { matcher: "/admin/invites/*", middlewares: [closedMerchantAdministration] },
    { matcher: "/admin/users", method: ["POST", "PUT", "PATCH", "DELETE"], middlewares: [closedMerchantAdministration] },
    { matcher: "/admin/users/*", method: ["POST", "PUT", "PATCH", "DELETE"], middlewares: [closedMerchantAdministration] },
    { matcher: "/store/customers", middlewares: [customerProfileHttp] },
    { matcher: "/store/customers/*", middlewares: [customerProfileHttp] },
    // Native GET /orders/:id treats knowledge of an order ID as authority. It
    // is not the owned/redacted history contract used by this storefront.
    { matcher: "/store/orders/:id", method: "GET", middlewares: [closedRawOrder] },
    { matcher: "/store/orders/:id/transfer/*", method: "POST", middlewares: [closedRawOrder] },
    {matcher:"/integrations/merchant-agent",method:"POST",bodyParser:{sizeLimit:"64kb"}},
    {matcher:"/admin/payment-gateways/:gateway/check",method:"POST",bodyParser:{sizeLimit:"4kb"}},
    {matcher:"/admin/customer-email-settings",method:"POST",bodyParser:{sizeLimit:"4kb"}},
    {matcher:"/admin/agent-connections",method:"POST",bodyParser:{sizeLimit:"4kb"}},
    {
      matcher: "/admin/moyasar-webhook-onboarding",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/integrations/brevo/events",
      method: "POST",
      bodyParser: { sizeLimit: "64kb" },
    },
    {
      matcher: "/admin/policy-documents/extract",
      method: "POST",
      bodyParser: { sizeLimit: "3mb" },
      middlewares: [authenticate("user", ["bearer", "session"])],
    },
    {
      matcher: "/admin/product-media",
      method: "POST",
      bodyParser: { sizeLimit: "8mb" },
      middlewares: [authenticate("user", ["bearer", "session"])],
    },
    {
      matcher: "/auth/*",
      bodyParser: { sizeLimit: "4kb" },
      middlewares: [authAbuseMiddleware],
    },
    {
      matcher: "/store/customers",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
      middlewares: [
        authenticate("customer", ["bearer", "session"], {
          allowUnregistered: true,
        }),
        registrationAbuseMiddleware,
      ],
    },
    {
      matcher: "/integrations/customer-auth",
      method: "POST",
      bodyParser: { sizeLimit: "6kb" },
    },
    {
      matcher: "/store/customer-password",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
      middlewares: [authenticate("customer", ["bearer"])],
    },
    {
      matcher: "/admin/merchant-password",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
      middlewares: [authenticate("user", ["bearer"])],
    },
    { matcher: "/store/*", middlewares: [customerSessionFence] },
    {
      matcher: "/store/customer-registration",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
      middlewares: [
        authenticate("customer", ["bearer"], { allowUnregistered: true }),
        registrationAbuseMiddleware,
      ],
    },
    {
      matcher: "/auth/token/refresh",
      method: "POST",
      middlewares: [customerSessionFence],
    },
    ...[
      "/auth/customer/emailpass/reset-password",
      "/auth/customer/emailpass/update",
    ].map((matcher) => ({
      matcher,
      method: "POST" as const,
      bodyParser: { sizeLimit: "6kb" },
      middlewares: [
        (_req: MedusaRequest, res: any, next: any) =>
          process.env.CUSTOMER_AUTH_SECURITY_ENABLED === "true" ||
          process.env.AUTH_RATE_LIMIT_ENABLED === "true"
            ? res.status(404).json({ code: "use_customer_recovery" })
            : next(),
      ],
    })),
    {
      matcher: "/store/customer-security",
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
    {
      matcher: "/store/customer-orders/*",
      middlewares: [authenticate("customer", ["bearer", "session"])],
    },
    {
      matcher: "/admin/merchant-report-jobs",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/merchant-report-jobs/*",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/product-catalog-export",
      method: "GET",
      middlewares: [authenticate("user", ["bearer", "session"])],
    },
    {
      matcher: "/admin/product-imports",
      method: "POST",
      bodyParser: { sizeLimit: "360kb" },
    },
    {
      matcher: "/admin/product-imports/*",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/merchant-order-refunds/*",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/merchant-order-operations/*",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/nowpayments-activation/recover",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/nowpayments-activation",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/store/merchant-checkout/*",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/store/*",
      method: ["POST", "PUT", "PATCH", "DELETE"],
      middlewares: [
        (req, res, next) =>
          process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true"
            ? authenticate("customer", ["bearer", "session"], {
                allowUnauthenticated: true,
              })(req, res, next)
            : next(),
      ],
    },
    {
      matcher: "/admin/merchant-payment-selection",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/store/iyzico-checkout/*",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
      middlewares: [
        authenticate("customer", ["bearer", "session"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {matcher:"/admin/saudi-fiscal-onboarding",method:"POST",bodyParser:{sizeLimit:"8kb"}},
    {
      matcher: "/admin/payment-gateways/:gateway",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/payment-connection",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/payment-connection/check",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/payment-connection/disable",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/merchant-taxonomy",
      method: "POST",
      bodyParser: { sizeLimit: "16kb" },
    },
    {
      matcher: "/admin/merchant-customers/:id/edit",
      method: "POST",
      bodyParser: { sizeLimit: "12kb" },
    },
    {
      matcher: "/admin/merchant-order-operations/:id/deliver",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/merchant-order-operations/:id/dispatch-items",
      method: "POST",
      bodyParser: { sizeLimit: "16kb" },
    },
    {
      matcher: "/admin/merchant-order-reviews/:id/decision",
      method: "POST",
      bodyParser: { sizeLimit: "6kb" },
    },
    {
      matcher: "/admin/merchant-returns/:id",
      method: "POST",
      bodyParser: { sizeLimit: "20kb" },
    },
    {
      matcher: "/admin/merchant-returns/:id/restock",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/merchant-returns/:id/refund",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/merchant-partial-refunds/:id/reconcile",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    { matcher: "/admin/*", middlewares: [merchantSessionFence] },
    {
      matcher: "/auth/token/refresh",
      method: "POST",
      middlewares: [merchantSessionFence],
    },
    {
      matcher: "/auth/user/emailpass/reset-password",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
      middlewares: [merchantNativeResetGuard],
    },
    {
      matcher: "/auth/user/emailpass/update",
      method: "POST",
      bodyParser: { sizeLimit: "6kb" },
      middlewares: [merchantNativeResetGuard],
    },
    {
      matcher: "/integrations/merchant-auth/*",
      method: "POST",
      bodyParser: { sizeLimit: "6kb" },
    },
    {
      matcher: "/admin/merchant-security",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/checkout-maintenance",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/*",
      method: ["POST", "PUT", "PATCH", "DELETE"],
      middlewares: [checkoutAdminWriteMiddleware],
    },
    {
      matcher: "/store/*",
      method: ["POST", "PUT", "PATCH", "DELETE"],
      middlewares: [checkoutWriteMiddleware],
    },
    {
      matcher: "/store/nowpayments/native-owner",
      method: "POST",
      middlewares: [
        authenticate("customer", ["bearer", "session"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/nowpayments/complete",
      method: "POST",
      middlewares: [
        authenticate("customer", ["bearer", "session"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/nowpayments/status",
      method: "POST",
      middlewares: [
        authenticate("customer", ["bearer", "session"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/nowpayments/handoff",
      method: "POST",
      middlewares: [
        authenticate("customer", ["bearer", "session"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/nowpayments/native-complete",
      method: "POST",
      middlewares: [
        authenticate("customer", ["bearer", "session"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/nowpayments/native-status",
      method: "POST",
      middlewares: [
        authenticate("customer", ["bearer", "session"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/nowpayments/*",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/admin/payment-activity/recover",
      method: "POST",
      bodyParser: { sizeLimit: "4kb" },
    },
    {
      matcher: "/integrations/nowpayments/ipn",
      method: "POST",
      bodyParser: { sizeLimit: "64kb" },
    },
    {
      matcher: "/integrations/moyasar/webhook",
      method: "POST",
      bodyParser: { sizeLimit: "16kb" },
    },
    {
      matcher: "/admin/blog-posts",
      method: "POST",
      bodyParser: { sizeLimit: "512kb" },
    },
    {
      matcher: "/admin/media-library",
      method: "POST",
      bodyParser: { sizeLimit: "8mb" },
    },
    {
      matcher: "/admin/storefront-content",
      method: "POST",
      bodyParser: { sizeLimit: "512kb" },
    },
    {
      matcher: "/store/carts/:id/shipping-methods",
      method: "POST",
      middlewares: [
        async (req: MedusaRequest, _res, next) => {
          try {
            const coverage = await deliveryCoverage(req.scope, req.params.id);
            const body = req.body as
              | { option_id?: string }
              | { option_id?: string }[];
            const options = Array.isArray(body) ? body : [body];
            if (
              !coverage.supported ||
              options.length !== 1 ||
              typeof options[0]?.option_id !== "string"
            )
              throw new MedusaError(
                MedusaError.Types.INVALID_DATA,
                "Delivery cannot cover this cart",
              );
            const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
            const { data } = await query.graph({
              entity: "shipping_option",
              fields: ["id", "shipping_profile_id"],
              filters: { id: options[0].option_id },
            });
            if (
              data.length !== 1 ||
              data[0].shipping_profile_id !== coverage.profile_id
            )
              throw new MedusaError(
                MedusaError.Types.INVALID_DATA,
                "Delivery cannot cover this cart",
              );
            next();
          } catch (error) {
            next(error);
          }
        },
      ],
    },
  ],
});
