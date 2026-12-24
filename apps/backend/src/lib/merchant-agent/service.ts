import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { randomBytes } from "node:crypto";
import {
  AgentError,
  bearer,
  digest,
  enabled,
  identifier,
  mintToken,
  productView,
  proposal,
  record,
  text,
} from "./policy";
const id = (prefix: string) => prefix + "_" + randomBytes(16).toString("hex");
const dbOf = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
export async function readConnections(scope: MedusaContainer, owner: string) {
  enabled();
  const db = dbOf(scope);
  const connections = await db("merchant_agent_connection")
    .where({ owner_id: owner })
    .select(
      "id",
      "name",
      "can_propose",
      "created_at",
      "expires_at",
      "revoked_at",
      "last_used_at",
    )
    .orderBy("created_at", "desc")
    .limit(20);
  const proposals = await db("merchant_agent_proposal as p")
    .join("merchant_agent_connection as c", "c.id", "p.connection_id")
    .where("c.owner_id", owner)
    .select("p.*", "c.name")
    .orderBy("p.created_at", "desc")
    .limit(50);
  const events = await db("merchant_agent_event as e")
    .join("merchant_agent_connection as c", "c.id", "e.connection_id")
    .where("c.owner_id", owner)
    .select("e.tool", "e.created_at", "c.name")
    .orderBy("e.created_at", "desc")
    .limit(30);
  return { connections, proposals, events };
}
/** Shared DB quota before password/MFA checks; does not require an email provider. */
export async function agentCreateBudget(scope: MedusaContainer, owner: string) {
  const hour = Math.floor(Date.now() / 3600000);
  const row = await dbOf(scope).raw(
    `insert into merchant_email_limit (id,count,last_at,expires_at) values (?,1,now(),?) on conflict(id) do update set count=merchant_email_limit.count+1,last_at=now(),updated_at=now() where merchant_email_limit.count<5 and merchant_email_limit.last_at<=now()-interval '5 seconds' returning id`,
    [
      digest("agent-create:" + owner + ":" + hour),
      new Date((hour + 2) * 3600000),
    ],
  );
  if (row.rows.length !== 1) throw new AgentError(429, "management_rate_limit");
}
export async function createConnection(
  scope: MedusaContainer,
  owner: string,
  raw: unknown,
) {
  enabled();
  const b = record(raw, ["name", "can_propose"]),
    name = text(b.name, 60);
  if (typeof b.can_propose !== "boolean")
    throw new AgentError(400, "invalid_request");
  const token = mintToken(),
    db = dbOf(scope);
  return db.transaction(async (trx) => {
    // Serialise management operations even for an installation with no connections yet.
    await trx.raw("select pg_advisory_xact_lock(hashtext(?))", [
      "merchant-agent:" + owner,
    ]);
    const rows = await trx("merchant_agent_connection")
      .where({ owner_id: owner })
      .select("id", "expires_at", "revoked_at");
    if (
      rows.filter(
        (r) => !r.revoked_at && new Date(r.expires_at).getTime() > Date.now(),
      ).length >= 5
    )
      throw new AgentError(409, "connection_limit");
    // Keep storage bounded. Expired/revoked keys and their evidence persist for 90 days.
    const old = await trx("merchant_agent_connection")
      .where({ owner_id: owner })
      .where("expires_at", "<", new Date(Date.now() - 90 * 86400000))
      .pluck("id");
    if (old.length) {
      await trx("merchant_agent_proposal").whereIn("connection_id", old).del();
      await trx("merchant_agent_event").whereIn("connection_id", old).del();
      await trx("merchant_agent_connection").whereIn("id", old).del();
    }
    if (rows.length - old.length >= 20)
      throw new AgentError(409, "connection_limit");
    const connection_id = id("agent"),
      expires_at = new Date(Date.now() + 30 * 86400000);
    await trx("merchant_agent_connection").insert({
      id: connection_id,
      owner_id: owner,
      name,
      can_propose: b.can_propose,
      token_hash: digest(token),
      expires_at,
    });
    return { id: connection_id, token, expires_at };
  });
}
export async function revokeConnection(
  scope: MedusaContainer,
  owner: string,
  value: unknown,
) {
  enabled();
  const connection_id = identifier(value, "agent");
  const changed = await dbOf(scope)("merchant_agent_connection")
    .where({ id: connection_id, owner_id: owner })
    .update({ revoked_at: new Date() });
  if (!changed) throw new AgentError(404, "not_found");
  return { revoked: true };
}
export async function dismissProposal(
  scope: MedusaContainer,
  owner: string,
  value: unknown,
) {
  enabled();
  const proposal_id = identifier(value, "aprop"),
    db = dbOf(scope);
  const changed = await db("merchant_agent_proposal")
    .where({ id: proposal_id })
    .whereIn(
      "connection_id",
      db("merchant_agent_connection").where({ owner_id: owner }).select("id"),
    )
    .del();
  if (!changed) throw new AgentError(404, "not_found");
  return { dismissed: true };
}
/** No arbitrary URL, query projection, native-admin forwarding or mutating native workflow. */
export async function callAgent(
  scope: MedusaContainer,
  authorization: unknown,
  raw: unknown,
) {
  enabled();
  const hash = digest(bearer(authorization));
  const b = record(raw, ["tool", "arguments"]);
  if (
    typeof b.tool!=="string" || !["list_products", "get_product", "propose_product_copy"].includes(
      String(b.tool),
    )
  )
    throw new AgentError(400, "unknown_tool");
  const args = record(
    b.arguments === undefined ? {} : b.arguments,
    b.tool === "list_products"
      ? ["offset"]
      : b.tool === "get_product"
        ? ["product_id"]
        : ["product_id", "expected_updated_at", "changes"],
  );
  const db = dbOf(scope);
  const outcome = await db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='3s';set local statement_timeout='8s'",
    );
    const connection = await trx("merchant_agent_connection")
      .where({ token_hash: hash })
      .forUpdate()
      .first();
    if (
      !connection ||
      connection.revoked_at ||
      new Date(connection.expires_at).getTime() <= Date.now()
    )
      throw new AgentError(401, "invalid_agent_key");
    const reset =
      Date.now() - new Date(connection.window_at).getTime() >= 60000;
    if (!reset && connection.request_count >= 30)
      throw new AgentError(429, "rate_limit");
    // Consume quota even when a permitted key submits an invalid/stale proposal.
    await trx("merchant_agent_connection")
      .where({ id: connection.id })
      .update({
        last_used_at: new Date(),
        request_count: reset ? 1 : connection.request_count + 1,
        ...(reset ? { window_at: new Date() } : {}),
      });
    let result: unknown;
    let failure: AgentError | undefined;
    try {
      if (b.tool === "propose_product_copy" && !connection.can_propose)
        throw new AgentError(403, "scope_required");
      const products = scope.resolve(Modules.PRODUCT);
      if (b.tool === "list_products") {
        const offset = args.offset ?? 0;
        if (
          !Number.isSafeInteger(offset) ||
          Number(offset) < 0 ||
          Number(offset) > 10000
        )
          throw new AgentError(400, "invalid_request");
        const rows = await products.listProducts(
          {},
          {
            take: 20,
            skip: Number(offset),
            select: ["id", "title", "status", "updated_at", "metadata"],
            order: { id: "ASC" },
          },
        );
        result = {
          products: rows.map(productView),
          offset,
          next_offset: rows.length === 20 ? Number(offset) + 20 : null,
        };
      } else {
        const input =
          b.tool === "propose_product_copy"
            ? proposal(args)
            : { product_id: identifier(args.product_id, "prod") };
        const rows = await products.listProducts(
          { id: input.product_id },
          {
            take: 1,
            select: ["id", "title", "status", "updated_at", "metadata"],
          },
        );
        if (!rows.length) throw new AgentError(404, "product_not_found");
        const product = productView(rows[0]);
        if (b.tool === "get_product") result = { product };
        else {
          const p = input as ReturnType<typeof proposal>;
          if (
            new Date(product.updated_at).toISOString() !==
            new Date(p.expected_updated_at).toISOString()
          )
            throw new AgentError(409, "stale_product");
          // One outstanding proposal per connection/product: retries replace rather than multiply it.
          const existing = await trx("merchant_agent_proposal")
            .where({ connection_id: connection.id, product_id: p.product_id })
            .first();
          const total = await trx("merchant_agent_proposal")
            .where({ connection_id: connection.id })
            .count("* as n")
            .first();
          if (!existing && Number(total?.n) >= 50)
            throw new AgentError(409, "proposal_limit");
          if (existing)
            await trx("merchant_agent_proposal")
              .where({ id: existing.id })
              .del();
          const proposal_id = id("aprop");
          await trx("merchant_agent_proposal").insert({
            id: proposal_id,
            connection_id: connection.id,
            ...p,
            changes: JSON.stringify(p.changes),
          });
          result = {
            proposal_id,
            status: "awaiting_merchant_review",
            product_changed: false,
          };
        }
      }
    } catch (error) {
      failure =
        error instanceof AgentError
          ? error
          : new AgentError(503, "agent_unavailable");
    }
    await trx("merchant_agent_event").insert({
      id: id("aevt"),
      connection_id: connection.id,
      tool: failure ? "request_declined" : b.tool,
    });
    const keep = trx("merchant_agent_event")
      .where({ connection_id: connection.id })
      .orderBy("created_at", "desc")
      .orderBy("id")
      .limit(100)
      .select("id");
    await trx("merchant_agent_event")
      .where({ connection_id: connection.id })
      .whereNotIn("id", keep)
      .del();
    return { result, failure };
  });
  if (outcome.failure) throw outcome.failure;
  return outcome.result;
}
