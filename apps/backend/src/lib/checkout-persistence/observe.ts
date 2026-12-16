import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import {
  checkoutPersistenceColumns,
  checkoutPersistenceReport,
  type SchemaIndex,
} from "./contract";
/** Catalog-only snapshot; read-only transaction, no merchant row access or DDL. */
export async function observeCheckoutPersistence(db: Knex) {
  return db.transaction(async (trx) => {
    await trx.raw("set transaction read only");
    await trx.raw("set local statement_timeout = '5s'");
    const { rows: scope } = await trx.raw("select current_schema() as name");
    const schema = scope[0]?.name;
    if (typeof schema !== "string" || !schema)
      throw Error("No current database schema");
    const tables = Object.keys(checkoutPersistenceColumns);
    const columns = await trx("information_schema.columns")
      .select({ table: "table_name", column: "column_name" })
      .where({ table_schema: schema })
      .whereIn("table_name", tables);
    const { rows } = await trx.raw(
      `select t.relname as "table", i.indisunique as "unique", i.indisvalid as valid, i.indimmediate as immediate,
      (i.indpred is not null) as partial, (i.indexprs is not null) as expression,
      array(select a.attname::text from unnest(i.indkey) with ordinality as k(attnum, ord)
            join pg_attribute a on a.attrelid = t.oid and a.attnum = k.attnum
            where k.ord <= i.indnkeyatts order by k.ord) as columns
      from pg_index i join pg_class t on t.oid = i.indrelid join pg_namespace n on n.oid = t.relnamespace
      where n.nspname = ? and t.relname = any(?::text[])`,
      [schema, tables],
    );
    return checkoutPersistenceReport(columns, rows as SchemaIndex[]);
  });
}
