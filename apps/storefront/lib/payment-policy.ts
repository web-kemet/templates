// Pure redirect policy; no credentials or provider calls.
export function hostedCheckoutUrl(value: unknown) {
  if (typeof value !== "string") throw Error("Missing hosted checkout");
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.hostname !== "nowpayments.io" ||
    url.port ||
    url.username ||
    url.password ||
    url.hash ||
    url.pathname !== "/payment/" ||
    !/^[1-9][0-9]{0,39}$/.test(url.searchParams.get("iid") || "") ||
    [...url.searchParams.keys()].length !== 1 ||
    [...url.searchParams.keys()].some((k) => k !== "iid")
  )
    throw Error("Untrusted hosted checkout");
  return url.href;
}
