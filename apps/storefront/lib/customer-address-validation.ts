/** Address-book countries follow the configured default market, never a posted market. */
export function customerAddressInput(form: FormData, allowed: string[]) {
  const limits: Record<string, number> = {
    address_name: 100,
    first_name: 100,
    last_name: 100,
    address_1: 200,
    address_2: 200,
    city: 100,
    postal_code: 30,
    country_code: 2,
    phone: 40,
  };
  const address = Object.fromEntries(
    Object.entries(limits).map(([name, max]) => {
      const raw = form.get(name);
      if (raw !== null && typeof raw !== "string")
        throw Error("Invalid address field");
      const value = (raw || "").trim();
      if (value.length > max || /[\x00-\x1f\x7f]/.test(value))
        throw Error("Invalid address field");
      return [name, value];
    }),
  );
  address.country_code = address.country_code.toLowerCase();
  if (
    !/^[a-z]{2}$/.test(address.country_code) ||
    !allowed.includes(address.country_code)
  )
    throw Error("Choose a country in the configured market");
  for (const name of [
    "first_name",
    "last_name",
    "address_1",
    "city",
    "postal_code",
  ])
    if (!address[name]) throw Error("Missing address field");
  return address;
}
