export function merchantCookiePolicy(input: {
  host: string;
  forwardedHost: string;
  forwardedProto: string;
  embeddedPreview: boolean;
  forceSecure: boolean;
}) {
  const hosts = [input.host, input.forwardedHost].map((h) =>
    h.split(",")[0].trim().toLowerCase().replace(/:\d+$/, ""),
  );
  const previewHost = hosts.some((h) => h.endsWith(".e2b.app"));
  // TLS terminates before Next: forwarded-proto can be absent or rewritten to http.
  // Explicit preview opt-in + the preview hostname, not proto alone, determines CHIPS.
  const secure =
    input.forceSecure ||
    input.forwardedProto.split(",")[0].trim() === "https" ||
    (input.embeddedPreview && previewHost);
  const embedded = input.embeddedPreview && secure;
  return {
    httpOnly: true,
    secure,
    sameSite: embedded ? ("none" as const) : ("lax" as const),
    partitioned: embedded,
    path: "/",
    maxAge: 60 * 60 * 4,
  };
}
