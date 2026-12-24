import { countryName } from "@bubbles/locale/merchant";
import { message } from "@bubbles/locale/merchant-messages";
import { currencyStep } from "../lib/merchant-validation";
import { saveShipping } from "../lib/shipping-actions";
import { MerchantSubmit } from "./merchant-submit";
import { MerchantChoiceList } from "./merchant-choice-list";
export type ShippingSetup = {
  revision: string;
  channel_id: string | null;
  currencies: string[];
  countries: { code: string; name: string }[];
  profiles: { id: string; name: string }[];
  locations: {
    id: string;
    name: string;
    sales_channels: { id: string }[];
    fulfillment_providers: { id: string }[];
    fulfillment_sets: {
      id: string;
      name: string;
      type: string;
      service_zones: {
        id: string;
        name: string;
        geo_zones: { type: string; country_code: string }[];
      }[];
    }[];
  }[];
  options: {
    id: string;
    name: string;
    shipping_profile_id: string;
    service_zone_id: string;
    price_type: string;
    provider_id: string;
    editable: boolean;
    rules: { attribute: string; value: string }[];
    prices: { currency_code: string; amount: number }[];
  }[];
};
export function MerchantShipping({
  data,
  locale,
  notice,
}: {
  data: ShippingSetup;
  locale: "ar" | "en" | "tr";
  notice?: string;
}) {
  const ar = locale === "ar";
  const sets = data.locations.flatMap((l) =>
    l.fulfillment_sets
      .filter((s) => s.type === "shipping")
      .map((s) => ({ ...s, location: l })),
  );
  const zones = sets.flatMap((s) =>
    s.service_zones.map((z) => ({ ...z, set: s })),
  );
  const usableZones = zones.filter(
    (z) =>
      z.set.location.sales_channels.some((c) => c.id === data.channel_id) &&
      z.set.location.fulfillment_providers.some(
        (p) => p.id === "manual_manual",
      ),
  );
  const hidden = (operation: string) => (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="operation" value={operation} />
      <input type="hidden" name="_revision" value={data.revision} />
    </>
  );
  const confirm = (
    <label className="m-check">
      <input type="checkbox" name="confirm" required />
      {message(locale, "m0406")}
    </label>
  );
  const name = (value = "") => (
    <label>
      {message(locale, "m0407")}
      <input name="name" maxLength={100} required defaultValue={value} />
    </label>
  );
  const prices = (values: { currency_code: string; amount: number }[] = []) => (
    <fieldset>
      <legend>{message(locale, "m0408")}</legend>
      <div className="m-form-grid">
        {data.currencies.map((c) => (
          <label key={c}>
            {c.toUpperCase()}
            <input
              aria-label={`${message(locale, "m0409")} ${c.toUpperCase()}`}
              dir="ltr"
              name={`price_${c}`}
              type="number"
              min="0"
              max="1000000"
              step={currencyStep(c)}
              defaultValue={
                values.find((p) => p.currency_code === c)?.amount ?? ""
              }
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
  return (
    <div className="m-shipping m-content">
      <p className="m-notice">{message(locale, "m0410")}</p>
      {notice && (
        <p role={notice === "saved" ? "status" : "alert"} className="m-notice">
          {notice === "saved"
            ? message(locale, "m0411")
            : message(locale, "m0412")}
        </p>
      )}
      <section className="m-panel">
        <h2>{message(locale, "m0413")}</h2>
        <p>{message(locale, "m0414")}</p>
        <ul>
          {data.profiles.map((p) => (
            <li key={p.id}>{p.name}</li>
          ))}
        </ul>
        <details>
          <summary>{message(locale, "m0415")}</summary>
          <form action={saveShipping} data-testid="profile-form">
            {hidden("profile")}
            {name()}
            {confirm}
            <MerchantSubmit>{message(locale, "m0416")}</MerchantSubmit>
          </form>
        </details>
      </section>
      <section className="m-panel">
        <h2>{message(locale, "m0417")}</h2>
        {data.locations.map((l) => (
          <div key={l.id}>
            <h3>{l.name}</h3>
            <p>
              {l.sales_channels.some((c) => c.id === data.channel_id)
                ? message(locale, "m0418")
                : message(locale, "m0419")}{" "}
              ·{" "}
              {l.fulfillment_providers.some((p) => p.id === "manual_manual")
                ? message(locale, "m0420")
                : message(locale, "m0421")}
            </p>
            {(!l.sales_channels.some((c) => c.id === data.channel_id) ||
              !l.fulfillment_providers.some(
                (p) => p.id === "manual_manual",
              )) && (
              <form action={saveShipping} data-testid="link-location-form">
                {hidden("link_location")}
                <input type="hidden" name="location_id" value={l.id} />
                <p>{message(locale, "m0422")}</p>
                {confirm}
                <MerchantSubmit>{message(locale, "m0423")}</MerchantSubmit>
              </form>
            )}
          </div>
        ))}
        <ul>
          {zones.map((z) => (
            <li key={z.id}>
              <strong>{z.name}</strong> — {z.set.location.name} / {z.set.name}:{" "}
              {z.geo_zones.map((g, i) => (
                <span key={i}>
                  {i ? ", " : ""}
                  {g.type === "country"
                    ? countryName(locale, g.country_code)
                    : message(locale, "m0424")}
                </span>
              ))}
            </li>
          ))}
        </ul>
        {zones
          .filter((z) => z.geo_zones.every((g) => g.type === "country"))
          .map((z) => (
            <details key={z.id}>
              <summary>
                {message(locale, "m0425")} — {z.name}
              </summary>
              <form action={saveShipping} data-testid="zone-edit-form">
                {hidden("update_zone")}
                <input type="hidden" name="set_id" value={z.set.id} />
                <input type="hidden" name="zone_id" value={z.id} />
                {name(z.name)}
                <MerchantChoiceList
                  key={`${z.id}-${data.revision}`}
                  name="countries"
                  label={message(locale, "m0426")}
                  searchLabel={message(locale, "searchCountries")}
                  initial={z.geo_zones
                    .map((g) => g.country_code.toLowerCase())
                    .join(",")}
                  choices={[
                    ...new Set([
                      ...data.countries.map((c) => c.code.toLowerCase()),
                      ...z.geo_zones.map((g) => g.country_code.toLowerCase()),
                    ]),
                  ].map((code) => ({
                    value: code,
                    label: countryName(locale, code),
                  }))}
                />
                <p>{message(locale, "m0427")}</p>
                {confirm}
                <MerchantSubmit>{message(locale, "m0428")}</MerchantSubmit>
              </form>
            </details>
          ))}
        <details>
          <summary>{message(locale, "m0429")}</summary>
          <form action={saveShipping} data-testid="set-form">
            {hidden("set")}
            {name()}
            <label>
              {message(locale, "m0430")}
              <select name="location_id" required defaultValue="">
                <option disabled value="">
                  {message(locale, "m0431")}
                </option>
                {data.locations.map((l) => (
                  <option value={l.id} key={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            {confirm}
            <MerchantSubmit>{message(locale, "m0432")}</MerchantSubmit>
          </form>
        </details>
        <details>
          <summary>{message(locale, "m0433")}</summary>
          <form action={saveShipping} data-testid="zone-form">
            {hidden("zone")}
            {name()}
            <label>
              {message(locale, "m0434")}
              <select name="set_id" required defaultValue="">
                <option value="" disabled>
                  {message(locale, "m0435")}
                </option>
                {sets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.location.name} / {s.name}
                  </option>
                ))}
              </select>
            </label>
            <MerchantChoiceList
              key={`new-zone-${data.revision}`}
              name="countries"
              label={message(locale, "m0436")}
              searchLabel={message(locale, "searchCountries")}
              choices={data.countries.map((c) => ({
                value: c.code.toLowerCase(),
                label: countryName(locale, c.code),
              }))}
            />
            {confirm}
            <MerchantSubmit>{message(locale, "m0438")}</MerchantSubmit>
          </form>
        </details>
      </section>
      <section className="m-panel">
        <h2>{message(locale, "m0439")}</h2>
        <p>{message(locale, "m0440")}</p>
        {data.options.map((o) => (
          <details key={o.id}>
            <summary>
              {o.name} —{" "}
              {data.profiles.find((p) => p.id === o.shipping_profile_id)
                ?.name || o.shipping_profile_id}
            </summary>
            <p>
              {zones.find((z) => z.id === o.service_zone_id)?.name ||
                o.service_zone_id}{" "}
              · {o.provider_id}
            </p>
            {o.editable ? (
              <form action={saveShipping} data-testid="rate-edit-form">
                {hidden("update_rate")}
                <input type="hidden" name="option_id" value={o.id} />
                {name(o.name)}
                {prices(o.prices)}
                <label className="m-check">
                  <input
                    type="checkbox"
                    name="enabled"
                    defaultChecked={
                      !o.rules.some(
                        (r) =>
                          r.attribute === "enabled_in_store" &&
                          r.value === "false",
                      )
                    }
                  />
                  {message(locale, "m0441")}
                </label>
                {confirm}
                <MerchantSubmit>{message(locale, "m0442")}</MerchantSubmit>
              </form>
            ) : (
              <p>{message(locale, "m0443")}</p>
            )}
          </details>
        ))}
        <details>
          <summary>{message(locale, "m0444")}</summary>
          <form action={saveShipping} data-testid="rate-form">
            {hidden("rate")}
            {name()}
            <label>
              {message(locale, "m0445")}
              <select name="profile_id" required defaultValue="">
                <option value="" disabled>
                  {message(locale, "m0446")}
                </option>
                {data.profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {message(locale, "m0447")}
              <select name="zone_id" required defaultValue="">
                <option value="" disabled>
                  {message(locale, "m0448")}
                </option>
                {usableZones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.set.location.name} / {z.name}
                  </option>
                ))}
              </select>
            </label>
            {!usableZones.length && (
              <p className="m-help">{message(locale, "m0449")}</p>
            )}
            {prices()}
            {confirm}
            <MerchantSubmit>{message(locale, "m0450")}</MerchantSubmit>
          </form>
        </details>
      </section>
    </div>
  );
}
