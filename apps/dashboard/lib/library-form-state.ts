export function libraryFormValues(form: FormData) {
  const limits = {
    operation: 16,
    id: 200,
    _revision: 128,
    alt_en: 300,
    alt_ar: 300,
  };
  const values: Record<string, string> = {};
  let invalid = false;
  for (const [key, max] of Object.entries(limits)) {
    const raw = form.get(key);
    values[key] = typeof raw === "string" ? raw.slice(0, max) : "";
    if (
      form.getAll(key).length > 1 ||
      (raw !== null && typeof raw !== "string") ||
      (typeof raw === "string" &&
        (raw.length > max || /[\u0000-\u001f\u007f]/.test(raw)))
    )
      invalid = true;
  }
  if (
    !["upload", "update"].includes(values.operation) ||
    !values._revision ||
    !values.alt_en.trim() ||
    !values.alt_ar.trim() ||
    (values.operation === "update" && !values.id)
  )
    invalid = true;
  const image = form.get("image");
  if (
    values.operation === "upload" &&
    (form.getAll("image").length !== 1 ||
      !(image instanceof File) ||
      !image.size ||
      image.size > 5 * 1024 * 1024)
  )
    invalid = true;
  if (values.operation === "upload") delete values.id;
  return { values, invalid };
}
