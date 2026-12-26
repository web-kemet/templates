import { marketTaxGuidance } from "./market-tax-guidance";
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  Modules,
  MedusaError,
} from "@medusajs/framework/utils";
import {
  updateStoresWorkflow,
  createRegionsWorkflow,
  updateRegionsWorkflow,
  createTaxRegionsWorkflow,
  createTaxRatesWorkflow,
  updateTaxRatesWorkflow,
  createPricePreferencesWorkflow,
  updatePricePreferencesWorkflow,
} from "@medusajs/medusa/core-flows";
import { brandRecord, brandRevision } from "./brand-settings";
function invalid(message: string): never {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message);
}
function text(value: unknown) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > 100 ||
    /[\x00-\x1f<>]/.test(value)
  )
    invalid("Supply plain text of 1–100 characters");
  return value.trim();
}
export async function publicCommerceSettings(scope: MedusaContainer) {
  const { store, service } = await brandRecord(scope);
  const details = await service.retrieveStore(store.id, {
    relations: ["supported_currencies"],
  });
  const regions = await scope
    .resolve(Modules.REGION)
    .listRegions({}, { take: 1000 });
  const currency = details.supported_currencies?.find(
    (c) => c.is_default,
  )?.currency_code;
  const matches = regions.filter((r) => r.currency_code === currency);
  // Legacy installations can resolve one unambiguous default-currency market without data migration.
  const region = store.default_region_id
    ? regions.find((r) => r.id === store.default_region_id)
    : matches.length === 1
      ? matches[0]
      : undefined;
  if (!region || !currency || region.currency_code !== currency)
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Configure one default market and matching currency",
    );
  return { region_id: region.id, currency_code: region.currency_code };
}
export async function commerceSettings(scope: MedusaContainer) {
  const { store, service } = await brandRecord(scope);
  const details = await service.retrieveStore(store.id, {
    relations: ["supported_currencies"],
  });
  const query = scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data: regions } = await query.graph({
    entity: "region",
    fields: [
      "id",
      "name",
      "currency_code",
      "automatic_taxes",
      "countries.iso_2",
      "countries.display_name",
    ],
  });
  const { data: tax_regions } = await query.graph({
    entity: "tax_region",
    fields: [
      "id",
      "country_code",
      "parent_id",
      "province_code",
      "provider_id",
      "tax_rates.id",
      "tax_rates.name",
      "tax_rates.code",
      "tax_rates.rate",
      "tax_rates.is_default",
      "tax_rates.is_combinable",
      "tax_rates.rules.id",
    ],
  });
  const preferences = await scope
    .resolve(Modules.PRICING)
    .listPricePreferences({}, { take: 1000 });
  const currencies = await scope
    .resolve(Modules.CURRENCY)
    .listCurrencies({}, { take: 1000 });
  const countries = await scope
    .resolve(Modules.REGION)
    .listCountries({}, { take: 1000 });
  let effective: null | { region_id: string; currency_code: string } = null;
  try {
    effective = await publicCommerceSettings(scope);
  } catch {}
  const state = {
    store_id: store.id,
    default_region_id: store.default_region_id || null,
    default_currency:
      details.supported_currencies?.find((c) => c.is_default)?.currency_code ||
      null,
    supported_currencies: (details.supported_currencies || []).map((c) => ({
      currency_code: c.currency_code,
      is_default: c.is_default,
    })),
    currency_preferences: preferences
      .filter((p) => p.attribute === "currency_code")
      .map((p) => ({
        id: p.id,
        currency_code: p.value,
        is_tax_inclusive: p.is_tax_inclusive,
      })),
    regions: regions.map((r) => ({
      ...r,
      is_tax_inclusive:
        preferences.find((p) => p.attribute === "region_id" && p.value === r.id)
          ?.is_tax_inclusive ?? null,
    })),
    tax_regions,
    tax_guidance: countries.map((c) => marketTaxGuidance(c.iso_2, tax_regions)),
    currencies: currencies.map((c) => ({ code: c.code, name: c.name })),
    countries: countries.map((c) => ({
      code: c.iso_2,
      name: c.display_name,
      region_id:
        regions.find((r) =>
          r.countries?.some((country) => country?.iso_2 === c.iso_2),
        )?.id || null,
    })),
    effective,
  };
  return { ...state, revision: brandRevision(state) };
}
export async function saveCommerceSettings(
  scope: MedusaContainer,
  body: Record<string, unknown>,
) {
  if (!body || body.confirm !== true)
    invalid("Explicit confirmation is required");
  return scope
    .resolve(Modules.LOCKING)
    .execute("platform-commerce-settings", async () => {
      const current = await commerceSettings(scope);
      if (current.revision !== body._revision)
        throw new MedusaError(
          MedusaError.Types.CONFLICT,
          "Commerce settings changed. Reload first.",
        );
      if (body.operation === "market") {
        const region = current.regions.find((r) => r.id === body.region_id);
        if (!region || !region.countries?.length)
          invalid("Choose an existing market with countries");
        const supported = current.supported_currencies.map((c) => ({
          currency_code: c.currency_code,
          is_default: c.currency_code === region.currency_code,
        }));
        if (!supported.some((c) => c.currency_code === region.currency_code))
          supported.push({
            currency_code: region.currency_code,
            is_default: true,
          });
        await updateStoresWorkflow(scope).run({
          input: {
            selector: { id: current.store_id },
            update: {
              default_region_id: region.id,
              supported_currencies: supported,
            },
          },
        });
      } else if (body.operation === "create_market") {
        const name = text(body.name);
        const currency =
          typeof body.currency_code === "string" ? body.currency_code : "";
        if (!current.currencies.some((c) => c.code === currency))
          invalid("Unsupported ISO currency");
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
          codes.some(
            (code) =>
              !current.countries.some((c) => c.code === code && !c.region_id),
          )
        )
          invalid(
            "Only unassigned valid countries may be added; existing markets are never reassigned here",
          );
        if (
          typeof body.automatic_taxes !== "boolean" ||
          typeof body.is_tax_inclusive !== "boolean"
        )
          invalid("Choose tax calculation and price inclusion");
        await createRegionsWorkflow(scope).run({
          input: {
            regions: [
              {
                name,
                currency_code: currency,
                countries: codes,
                automatic_taxes: body.automatic_taxes,
                is_tax_inclusive: body.is_tax_inclusive,
              },
            ],
          },
        });
      } else if (body.operation === "currency_tax_mode") {
        const currency =
          typeof body.currency_code === "string" ? body.currency_code : "";
        if (
          !current.currencies.some((c) => c.code === currency) ||
          typeof body.is_tax_inclusive !== "boolean"
        )
          invalid("Choose a valid currency and tax inclusion");
        const preference = current.currency_preferences.find(
          (p) => p.currency_code === currency,
        );
        if (preference)
          await updatePricePreferencesWorkflow(scope).run({
            input: {
              selector: { id: preference.id },
              update: { is_tax_inclusive: body.is_tax_inclusive },
            },
          });
        else
          await createPricePreferencesWorkflow(scope).run({
            input: [
              {
                attribute: "currency_code",
                value: currency,
                is_tax_inclusive: body.is_tax_inclusive,
              },
            ],
          });
      } else if (body.operation === "tax_mode") {
        const region = current.regions.find((r) => r.id === body.region_id);
        if (!region) invalid("Unknown market");
        if (
          typeof body.automatic_taxes !== "boolean" ||
          typeof body.is_tax_inclusive !== "boolean"
        )
          invalid("Choose tax calculation and price inclusion");
        if (region.is_tax_inclusive === null)
          invalid(
            "Market price preference missing. Repair through native administration before editing.",
          );
        await updateRegionsWorkflow(scope).run({
          input: {
            selector: { id: region.id },
            update: {
              automatic_taxes: body.automatic_taxes,
              is_tax_inclusive: body.is_tax_inclusive,
            },
          },
        });
      } else if (
        body.operation === "country_tax" ||
        body.operation === "market_country_tax"
      ) {
        if (body.tax_confirm !== true) invalid("Confirm tax responsibility");
        const country =
          typeof body.country_code === "string" ? body.country_code : "";
        if (!current.countries.some((c) => c.code === country))
          invalid("Unknown country");
        if (
          marketTaxGuidance(country, current.tax_regions).setup_policy ===
          "jurisdiction_required"
        )
          invalid(
            "This country requires state/local jurisdiction tax setup; no country-wide default rate can be applied here",
          );
        const guidedRegion =
          body.operation === "market_country_tax"
            ? current.regions.find((r) => r.id === body.region_id)
            : undefined;
        if (body.operation === "market_country_tax") {
          if (
            !guidedRegion ||
            guidedRegion.countries?.length !== 1 ||
            guidedRegion.countries[0]?.iso_2 !== country
          )
            invalid(
              "Guided tax setup requires the selected market's single country",
            );
          if (
            guidedRegion.is_tax_inclusive === null ||
            typeof body.is_tax_inclusive !== "boolean" ||
            body.automatic_taxes !== true
          )
            invalid("Confirm automatic calculation and price inclusion");
          if (!marketTaxGuidance(country, current.tax_regions).editable)
            invalid("Advanced tax configuration is read-only here");
        }
        const rate = body.rate;
        if (
          typeof rate !== "number" ||
          !Number.isFinite(rate) ||
          rate < 0 ||
          rate > 100 ||
          Math.abs(rate * 10000 - Math.round(rate * 10000)) > 0.00001
        )
          invalid("Tax must be from 0 to 100, at most four decimals");
        const name = text(body.name),
          code = text(body.code);
        const root = current.tax_regions.find(
          (r) => r.country_code === country && !r.parent_id && !r.province_code,
        );
        if (!root) {
          await createTaxRegionsWorkflow(scope).run({
            input: [
              {
                country_code: country,
                provider_id: "tp_system",
                default_tax_rate: { name, code, rate },
              },
            ],
          });
        } else {
          if (
            root.provider_id !== "tp_system" ||
            current.tax_regions.some((r) => r.parent_id === root.id) ||
            root.tax_rates?.some(
              (r) => !r?.is_default || r.is_combinable || r.rules?.length,
            ) ||
            (root.tax_rates || []).length > 1
          )
            invalid("Advanced tax configuration is read-only here");
          const existing = root.tax_rates?.[0];
          if (existing)
            await updateTaxRatesWorkflow(scope).run({
              input: {
                selector: { id: existing.id },
                update: { name, code, rate },
              },
            });
          else
            await createTaxRatesWorkflow(scope).run({
              input: [
                { tax_region_id: root.id, name, code, rate, is_default: true },
              ],
            });
        }
        if (guidedRegion) {
          // Native rates first, then native calculation mode. A later failure is reported;
          // these two workflows are not one cross-module transaction. Reload before retry.
          await updateRegionsWorkflow(scope).run({
            input: {
              selector: { id: guidedRegion.id },
              update: {
                automatic_taxes: true,
                is_tax_inclusive: body.is_tax_inclusive as boolean,
              },
            },
          });
        }
      } else invalid("Unknown operation");
      return commerceSettings(scope);
    });
}
