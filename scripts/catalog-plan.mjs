export const realProducts = [
  {
    handle: "bubbles-aloe-vera",
    en: "Aloe vera",
    ar: "ألوفيرا",
    media: "aloe-vera",
  },
  {
    handle: "bubbles-lavender",
    en: "Lavender",
    ar: "لافندر",
    media: "lavender",
  },
  {
    handle: "bubbles-strawberry",
    en: "Strawberry",
    ar: "فراولة",
    media: "strawberry",
  },
  { handle: "bubbles-coffee", en: "Coffee", ar: "قهوة", media: "coffee" },
  {
    handle: "bubbles-honey",
    en: "Honey + musk",
    ar: "عسل + مسك",
    media: "honey",
  },
  {
    handle: "bubbles-musk-charcoal",
    en: "Charcoal + musk",
    ar: "فحم + مسك",
    media: "musk-charcoal",
  },
];
const obsolete = new Set(
  [
    "olive",
    "rose",
    "oat",
    "coconut",
    "lemon",
    "mint",
    "almond",
    "cedar",
    "orange",
    "unscented",
  ].map((s) => `bubbles-${s}`),
);
export function catalogPlan(products) {
  for (const definition of realProducts) {
    if (products.filter((p) => p.handle === definition.handle).length > 1)
      throw new Error(`Ambiguous handle: ${definition.handle}`);
  }
  return {
    preserve: products.filter((p) =>
      realProducts.some((d) => d.handle === p.handle),
    ),
    create: realProducts.filter(
      (d) => !products.some((p) => p.handle === d.handle),
    ),
    withdraw: products.filter(
      (p) =>
        obsolete.has(p.handle) &&
        p.metadata?.demo === true &&
        p.metadata?.bubbles_catalog_withdrawn !== true,
    ),
    untouched: products.filter(
      (p) =>
        !realProducts.some((d) => d.handle === p.handle) &&
        !(obsolete.has(p.handle) && p.metadata?.demo === true),
    ),
  };
}
