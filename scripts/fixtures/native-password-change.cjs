const assert = require("node:assert/strict");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
const {
  createCustomerAccountWorkflow,
} = require("@medusajs/medusa/core-flows");
module.exports = async function ({ container, lib }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const saved = { ...process.env };
  const auth = container.resolve(Modules.AUTH),
    db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  try {
    process.env.AUTH_RATE_LIMIT_ENABLED = "true";
    process.env.AUTH_RATE_LIMIT_SECRET = "b7".repeat(32);
    process.env.CUSTOMER_AUTH_SECURITY_ENABLED = "true";
    process.env.MERCHANT_AUTH_SECURITY_ENABLED = "true";
    // Password changes must not depend on transactional email credentials or delivery.
    process.env.CUSTOMER_AUTH_EMAIL_ENABLED = "false";
    process.env.MERCHANT_AUTH_EMAIL_ENABLED = "false";
    const { changeOwnPassword, passwordChangeInput } = lib("change-password");
    assert.throws(() =>
      passwordChangeInput(
        { current_password: "old", new_password: "new", mfa_code: "" },
        "customer",
      ),
    );
    for (const actor of ["customer", "user"]) {
      const email = `password-change-${actor}@example.test`,
        old = "native-original-password-123",
        next = "native-replacement-password-456";
      const registered = await auth.register("emailpass", {
        body: { email, password: old },
      });
      assert.equal(registered.success, true);
      let actorId;
      if (actor === "customer") {
        await createCustomerAccountWorkflow(container).run({
          input: {
            authIdentityId: registered.authIdentity.id,
            customerData: { email, first_name: "Password" },
          },
        });
        actorId = (await auth.retrieveAuthIdentity(registered.authIdentity.id))
          .app_metadata.customer_id;
      } else {
        const user = await container
          .resolve(Modules.USER)
          .createUsers({ email, first_name: "Password" });
        actorId = user.id;
        await auth.updateAuthIdentities({
          id: registered.authIdentity.id,
          app_metadata: { user_id: actorId },
        });
      }
      const claims = {
        actor_type: actor,
        actor_id: actorId,
        auth_identity_id: registered.authIdentity.id,
        iat: Math.floor(Date.now() / 1000),
      };
      const body = { current_password: old, new_password: next, mfa_code: "" };
      await assert.rejects(
        changeOwnPassword(container, actor, claims, {
          ...body,
          current_password: "wrong",
        }),
      );
      assert.equal(
        await db("merchant_session_fence")
          .where({
            id:
              (actor === "customer" ? "customer:" : "") +
              claims.auth_identity_id,
          })
          .first(),
        undefined,
      );
      await assert.rejects(
        changeOwnPassword(
          container,
          actor,
          { ...claims, auth_identity_id: "authid_other" },
          body,
        ),
      );
      await assert.rejects(
        changeOwnPassword(container, actor, claims, {
          ...body,
          email: "other@example.test",
        }),
      );
      const outcomes = await Promise.allSettled(
        [1, 2].map(() => changeOwnPassword(container, actor, claims, body)),
      );
      assert.equal(outcomes.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal(
        (
          await auth.authenticate("emailpass", {
            body: { email, password: old },
          })
        ).success,
        false,
      );
      assert.equal(
        (
          await auth.authenticate("emailpass", {
            body: { email, password: next },
          })
        ).success,
        true,
      );
      assert.ok(
        await db("merchant_session_fence")
          .where({
            id:
              (actor === "customer" ? "customer:" : "") +
              claims.auth_identity_id,
          })
          .first(),
      );
      const owner = await container
        .resolve(actor === "customer" ? Modules.CUSTOMER : Modules.USER)
        [actor === "customer" ? "retrieveCustomer" : "retrieveUser"](actorId);
      assert.equal(owner.email, email);
      await assert.rejects(
        changeOwnPassword(container, actor, claims, {
          ...body,
          current_password: next,
          new_password: old,
        }),
      );
    }
    console.log(
      "Native password changes PASS: customer + merchant, no email dependency/change, wrong-password/foreign-identity/extra-field rejection, concurrent change serialized, old credentials fail/new credentials succeed, durable revocation and stale retry rejected.",
    );
  } finally {
    for (const key of [
      "AUTH_RATE_LIMIT_ENABLED",
      "AUTH_RATE_LIMIT_SECRET",
      "CUSTOMER_AUTH_SECURITY_ENABLED",
      "MERCHANT_AUTH_SECURITY_ENABLED",
      "CUSTOMER_AUTH_EMAIL_ENABLED",
      "MERCHANT_AUTH_EMAIL_ENABLED",
    ]) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
};
