import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  Modules,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  createShippingOptionsWorkflow,
  updateShippingOptionsWorkflow,
  createServiceZonesWorkflow,
  createLocationFulfillmentSetWorkflow,
  updateServiceZonesWorkflow,
  batchLinksWorkflow,
} from "@medusajs/medusa/core-flows";
import { brandRecord, brandRevision } from "./brand-settings";
export async function shippingSetup(scope: MedusaContainer) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data: locations } = await query.graph({
    entity: "stock_location",
    fields: [
      "id",
      "name",
      "sales_channels.id",
      "fulfillment_providers.id",
      "fulfillment_sets.id",
      "fulfillment_sets.name",
      "fulfillment_sets.type",
      "fulfillment_sets.service_zones.id",
      "fulfillment_sets.service_zones.name",
      "fulfillment_sets.service_zones.geo_zones.type",
      "fulfillment_sets.service_zones.geo_zones.country_code",
    ],
  });
  const { data: options } = await query.graph({
    entity: "shipping_option",
    fields: [
      "id",
      "name",
      "price_type",
      "provider_id",
      "shipping_profile_id",
      "service_zone_id",
      "rules.id",
      "rules.attribute",
      "rules.operator",
      "rules.value",
      "prices.id",
      "prices.currency_code",
      "prices.amount",
      "prices.price_list_id",
      "prices.min_quantity",
      "prices.max_quantity",
      "prices.price_rules.attribute",
      "prices.price_rules.value",
    ],
  });
  const service = scope.resolve(Modules.FULFILLMENT);
  const profiles = await service.listShippingProfiles({}, { take: 1000 });
  const { service: stores, store } = await brandRecord(scope);
  const details = await stores.retrieveStore(store.id, {
    relations: ["supported_currencies"],
  });
  const countries = await scope
    .resolve(Modules.REGION)
    .listCountries({}, { take: 1000 });
  const markets = await scope
    .resolve(Modules.REGION)
    .listRegions({}, { take: 1000 });
  const state = {
    locations,
    options,
    profiles: profiles.map((p) => ({ id: p.id, name: p.name })),
    currencies: [
      ...new Set([
        ...(details.supported_currencies || []).map((c) => c.currency_code),
        ...markets.map((r) => r.currency_code),
      ]),
    ].sort(),
    countries: countries
      .map((c) => ({ code: c.iso_2, name: c.display_name }))
      .sort((a, b) => a.code.localeCompare(b.code)),
    channel_id: store.default_sales_channel_id,
  };
  return { ...state, revision: brandRevision(state) };
}
function invalid(message: string): never {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message);
}
function text(value: unknown) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.trim().length > 100 ||
    /[\x00-\x1f<>]/.test(value)
  )
    invalid("A plain name of 1–100 characters is required");
  return value.trim();
}
export async function saveShippingSetup(
  scope: MedusaContainer,
  body: Record<string, unknown>,
) {
  if (!body || body.confirm !== true)
    invalid("Explicit confirmation is required");
  return scope
    .resolve(Modules.LOCKING)
    .execute("platform-shipping-setup", async () => {
      const current = await shippingSetup(scope);
      if (body._revision !== current.revision)
        throw new MedusaError(
          MedusaError.Types.CONFLICT,
          "Shipping setup changed. Reload before saving.",
        );
      const fulfillment = scope.resolve(Modules.FULFILLMENT);
      const operation = body.operation;
      if (operation === "profile") {
        const name = text(body.name);
        if (
          current.profiles.some(
            (p) => p.name.toLowerCase() === name.toLowerCase(),
          )
        )
          invalid("A profile with this name exists");
        await fulfillment.createShippingProfiles({ name, type: "custom" });
      } else if (operation === "set") {
        const location = current.locations.find(
          (l) => l.id === body.location_id,
        );
        if (!location) invalid("Choose an existing stock location");
        await createLocationFulfillmentSetWorkflow(scope).run({
          input: {
            location_id: location.id,
            fulfillment_set_data: { name: text(body.name), type: "shipping" },
          },
        });
      } else if (operation === "link_location") {
        const location = current.locations.find(
          (l) => l.id === body.location_id,
        );
        if (!location || !current.channel_id)
          invalid("Choose a location and configure a default channel");
        const create: Record<string, Record<string, string>>[] = [];
        if (!location.sales_channels?.some((c) => c?.id === current.channel_id))
          create.push({
            [Modules.SALES_CHANNEL]: { sales_channel_id: current.channel_id },
            [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
          });
        if (
          !location.fulfillment_providers?.some(
            (p) => p?.id === "manual_manual",
          )
        )
          create.push({
            [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
            [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
          });
        if (create.length)
          await batchLinksWorkflow(scope).run({ input: { create } });
      } else if (operation === "zone" || operation === "update_zone") {
        const set = current.locations
          .flatMap((l) => l.fulfillment_sets || [])
          .find((s) => s?.id === body.set_id && s?.type === "shipping");
        if (!set)
          invalid(
            "Choose a shipping fulfillment set linked to a stock location",
          );
        const codes =
          typeof body.countries === "string"
            ? [
                ...new Set(
                  body.countries
                    .toLowerCase()
                    .split(",")
                    .map((c) => c.trim())
                    .filter(Boolean),
                ),
              ]
            : [];
        if (
          !codes.length ||
          codes.length > 100 ||
          codes.some((code) => !current.countries.some((c) => c.code === code))
        )
          invalid("Choose valid ISO country codes");
        const name = text(body.name);
        if (
          set.service_zones?.some(
            (z) =>
              z?.id !== body.zone_id &&
              z?.name.toLowerCase() === name.toLowerCase(),
          )
        )
          invalid("Zone name already exists in this set");
        const geo_zones = codes.map((country_code) => ({
          type: "country" as const,
          country_code,
        }));
        if (operation === "update_zone") {
          const zone = set.service_zones?.find((z) => z?.id === body.zone_id);
          if (!zone || zone.geo_zones?.some((g) => g?.type !== "country"))
            invalid("Only country-only zones can be edited here");
          await updateServiceZonesWorkflow(scope).run({
            input: { selector: { id: zone.id }, update: { name, geo_zones } },
          });
        } else
          await createServiceZonesWorkflow(scope).run({
            input: { data: [{ name, fulfillment_set_id: set.id, geo_zones }] },
          });
      } else if (operation === "rate" || operation === "update_rate") {
        const name = text(body.name);
        const prices = body.prices;
        if (
          !Array.isArray(prices) ||
          !prices.length ||
          prices.length > current.currencies.length
        )
          invalid("Supply prices for supported currencies");
        const seen = new Set<string>();
        const validated = prices.map((p: unknown) => {
          if (!p || typeof p !== "object") invalid("Invalid price");
          const price = p as Record<string, unknown>;
          const currency_code = price.currency_code;
          if (
            typeof currency_code !== "string" ||
            !current.currencies.includes(currency_code) ||
            seen.has(currency_code)
          )
            invalid("Unsupported or duplicate currency");
          seen.add(currency_code);
          const amount = price.amount;
          if (
            typeof amount !== "number" ||
            !Number.isFinite(amount) ||
            amount < 0 ||
            amount > 1000000 ||
            Math.abs(
              amount *
                10 **
                  (new Intl.NumberFormat("en", {
                    style: "currency",
                    currency: currency_code.toUpperCase(),
                  }).resolvedOptions().maximumFractionDigits ?? 2) -
                Math.round(
                  amount *
                    10 **
                      (new Intl.NumberFormat("en", {
                        style: "currency",
                        currency: currency_code.toUpperCase(),
                      }).resolvedOptions().maximumFractionDigits ?? 2),
                ),
            ) > 0.00001
          )
            invalid(
              "Use an amount from 0 to 1000000 with currency-appropriate decimal precision",
            );
          return { currency_code, amount };
        });
        if (operation === "rate") {
          const location = current.locations.find((l) =>
            (l.fulfillment_sets || []).some(
              (s) =>
                s?.type === "shipping" &&
                s.service_zones?.some((z) => z?.id === body.zone_id),
            ),
          );
          if (
            !location ||
            !location.sales_channels?.some((c) => c?.id === current.channel_id)
          )
            invalid(
              "Zone stock location must be linked to the default sales channel",
            );
          if (
            !location.fulfillment_providers?.some(
              (p) => p?.id === "manual_manual",
            )
          )
            invalid("Manual fulfillment must be enabled on this location");
          if (!current.profiles.some((p) => p.id === body.profile_id))
            invalid("Choose a shipping profile");
          await createShippingOptionsWorkflow(scope).run({
            input: [
              {
                name,
                price_type: "flat",
                provider_id: "manual_manual",
                service_zone_id: body.zone_id as string,
                shipping_profile_id: body.profile_id as string,
                type: {
                  label: name,
                  description: "Merchant-configured flat shipping rate",
                  code: "merchant-flat",
                },
                prices: validated,
                rules: [
                  {
                    attribute: "enabled_in_store",
                    operator: "eq",
                    value: "true",
                  },
                  { attribute: "is_return", operator: "eq", value: "false" },
                ],
              },
            ],
          });
        } else {
          const option = current.options.find((o) => o.id === body.option_id);
          if (!option || !simpleFlatRate(option, current.currencies))
            invalid("Only simple manual flat rates can be edited here");
          if (typeof body.enabled !== "boolean")
            invalid("Choose rate visibility");
          await updateShippingOptionsWorkflow(scope).run({
            input: [
              {
                id: option.id,
                name,
                prices: validated,
                rules: [
                  {
                    attribute: "enabled_in_store",
                    operator: "eq",
                    value: String(body.enabled),
                  },
                  { attribute: "is_return", operator: "eq", value: "false" },
                ],
              },
            ],
          });
        }
      } else invalid("Unknown operation");
      return shippingSetup(scope);
    });
}
// Never flatten an advanced native-admin rate, conditional price or return method.
export function simpleFlatRate(
  option: {
    price_type?: string;
    provider_id?: string;
    rules?:
      | ({ attribute?: string; operator?: string; value?: unknown } | null)[]
      | null;
    prices?:
      | ({
          currency_code?: string;
          price_list_id?: string | null;
          min_quantity?: number | null;
          max_quantity?: number | null;
          price_rules?: unknown[] | null;
        } | null)[]
      | null;
  },
  currencies?: string[],
) {
  const attributes = (option.rules || []).map((r) => r?.attribute);
  if (new Set(attributes).size !== attributes.length) return false;
  return (
    (!currencies ||
      !option.prices?.some(
        (p) => !p?.currency_code || !currencies.includes(p.currency_code),
      )) &&
    option.price_type === "flat" &&
    option.provider_id === "manual_manual" &&
    Boolean(option.prices?.length) &&
    !option.prices?.some(
      (p) =>
        !p ||
        p.price_list_id ||
        p.min_quantity ||
        p.max_quantity ||
        p.price_rules?.length,
    ) &&
    !option.rules?.some(
      (r) =>
        !r ||
        !["enabled_in_store", "is_return"].includes(r.attribute || "") ||
        r.operator !== "eq" ||
        !["true", "false"].includes(String(r.value)) ||
        (r.attribute === "is_return" && r.value !== "false"),
    )
  );
}
