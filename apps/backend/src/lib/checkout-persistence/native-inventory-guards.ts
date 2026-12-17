import type { Knex } from "@medusajs/framework/mikro-orm/knex";
/** Explicit post-native-schema installation; initial holds cannot yet be fulfilled/released. */
export async function installInitialInventoryGuards(trx: Knex.Transaction) {
  if (trx?.isTransaction !== true)
    throw Error("Inventory guards require transaction");
  await trx.raw(
    `lock table gateway_admission_inventory,reservation_item,inventory_level in access exclusive mode`,
  );
  if (await trx("gateway_admission_inventory").first())
    throw Error("Install inventory guards before commitments exist");
  await trx.raw(`
    create function gateway_inventory_initial_guard() returns trigger language plpgsql as $$
    begin
      if TG_OP='TRUNCATE' then
        if exists(select 1 from gateway_admission_inventory) then raise exception 'Initial admission inventory protected'; end if;
        return null;
      end if;
      if TG_TABLE_NAME='reservation_item' then
        if exists(select 1 from gateway_admission_inventory where reservation_id=OLD.id) then
          if TG_OP='DELETE' then raise exception 'Initial admission inventory protected'; end if;
          if (to_jsonb(NEW)-'updated_at') is distinct from (to_jsonb(OLD)-'updated_at') then raise exception 'Initial admission inventory protected'; end if;
        end if;
      else
        if exists(select 1 from gateway_admission_inventory where inventory_item_id=OLD.inventory_item_id and location_id=OLD.location_id) then
          if TG_OP='DELETE' then raise exception 'Initial admission inventory level protected'; end if;
          if NEW.id is distinct from OLD.id or NEW.inventory_item_id is distinct from OLD.inventory_item_id or NEW.location_id is distinct from OLD.location_id or NEW.deleted_at is not null
            or NEW.reserved_quantity < (select coalesce(sum(quantity),0) from gateway_admission_inventory where inventory_item_id=OLD.inventory_item_id and location_id=OLD.location_id)
            or NEW.stocked_quantity < NEW.reserved_quantity
            or (NEW.raw_reserved_quantity->>'value')::numeric is distinct from NEW.reserved_quantity
            or (NEW.raw_stocked_quantity->>'value')::numeric is distinct from NEW.stocked_quantity
          then raise exception 'Initial admission inventory level protected'; end if;
        end if;
      end if;
      if TG_OP='DELETE' then return OLD; end if; return NEW;
    end $$;
    create trigger gateway_inventory_reservation_guard before update or delete on reservation_item for each row execute function gateway_inventory_initial_guard();
    create trigger gateway_inventory_level_guard before update or delete on inventory_level for each row execute function gateway_inventory_initial_guard();
    create trigger gateway_inventory_reservation_truncate before truncate on reservation_item for each statement execute function gateway_inventory_initial_guard();
    create trigger gateway_inventory_level_truncate before truncate on inventory_level for each statement execute function gateway_inventory_initial_guard();
  `);
}
