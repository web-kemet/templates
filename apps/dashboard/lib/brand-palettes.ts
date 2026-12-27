/** Color presets for the existing storefront theme; never replace identity or assets. */
export const brandColorKeys = [
  "foam",
  "aqua",
  "mint",
  "periwinkle",
  "apricot",
  "ink",
] as const;
export type BrandColorKey = (typeof brandColorKeys)[number];
export const brandPalettes = [
  {
    id: "sea",
    name: { en: "Sea", ar: "البحر", tr: "Deniz" },
    colors: {
      foam: "#FCFDFD",
      aqua: "#E6F7F5",
      mint: "#0F7D73",
      periwinkle: "#664FB2",
      apricot: "#F3A638",
      ink: "#123C42",
    },
  },
  {
    id: "midnight",
    name: { en: "Midnight", ar: "منتصف الليل", tr: "Gece" },
    colors: {
      foam: "#FFFFFF",
      aqua: "#EFF6FF",
      mint: "#1D4ED8",
      periwinkle: "#6D28D9",
      apricot: "#FBBF24",
      ink: "#172554",
    },
  },
  {
    id: "warm",
    name: { en: "Warm", ar: "دافئ", tr: "Sıcak" },
    colors: {
      foam: "#FFFBF5",
      aqua: "#FFF1DF",
      mint: "#7C2D12",
      periwinkle: "#7E22CE",
      apricot: "#FDBA74",
      ink: "#292524",
    },
  },
] as const;
export function selectedBrandPalette(values: Record<string, string>) {
  return (
    brandPalettes.find((p) =>
      brandColorKeys.every(
        (k) => values[k]?.toLowerCase() === p.colors[k].toLowerCase(),
      ),
    )?.id ?? "custom"
  );
}
export function applyBrandPalette(values: Record<string, string>, id: string) {
  const preset = brandPalettes.find((p) => p.id === id);
  if (!preset) throw Error("Unknown color preset");
  return { ...values, ...preset.colors };
}
export function isBrandColor(key: string): key is BrandColorKey {
  return (brandColorKeys as readonly string[]).includes(key);
}
