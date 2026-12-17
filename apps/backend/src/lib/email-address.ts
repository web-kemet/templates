export function merchantEmail(value: unknown) {
  if (typeof value !== "string") throw Error("Invalid email");
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(email))
    throw Error("Invalid email");
  return email;
}
