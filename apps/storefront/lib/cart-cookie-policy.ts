/** Explicit embedded-preview mode requires HTTPS; ordinary shops retain Lax cookies. */
export function cartCookiePolicy(input: {
  host: string;
  forwardedHost: string;
  forwardedProto: string;
  embeddedPreview: boolean;
  forceSecure: boolean;
}) {
  // Explicit deployment opt-in is authoritative: TLS proxies can replace both host
  // headers and proto. Never infer iframe support solely from the public hostname.
  const embedded = input.embeddedPreview;
  return {
    httpOnly: true,
    secure:
      input.forceSecure ||
      input.forwardedProto.split(",")[0].trim() === "https" ||
      embedded,
    sameSite: embedded ? ("none" as const) : ("lax" as const),
    partitioned: embedded,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  };
}
