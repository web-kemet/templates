import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const css = readFileSync(
  new URL("../packages/ui/src/styles/globals.css", import.meta.url),
  "utf8",
);
const tokens = Object.fromEntries(
  [...css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/gi)].map(
    ([, name, value]) => [name, value],
  ),
);
const brandPalette = {
  "foam-white": "#FCFDFD",
  "aqua-foam": "#E6F7F5",
  "sparkling-mint": "#0F7D73",
  "periwinkle-calm": "#664FB2",
  "sunbeam-apricot": "#F3A638",
  "deep-teal-ink": "#123C42",
};
for (const [name, hex] of Object.entries(brandPalette))
  assert.equal(
    tokens[name]?.toUpperCase(),
    hex,
    `${name} must match the user palette`,
  );
function luminance(hex) {
  const values = hex
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
}
const pairs = [
  ["foreground", "background", 4.5],
  ["foam-white", "periwinkle-calm", 4.5],
  ["deep-teal-ink", "sunbeam-apricot", 4.5],
  ["muted-foreground", "background", 4.5],
  ["muted-foreground", "muted", 4.5],
  ["primary-foreground", "primary", 4.5],
  ["primary-foreground", "brand-strong", 4.5],
  ["accent-foreground", "brand-soft", 4.5],
  ["brand-strong", "background", 4.5],
  ["success", "success-soft", 4.5],
  ["success", "background", 4.5],
  ["warning", "warning-soft", 4.5],
  ["destructive", "background", 4.5],
  ["input", "background", 3],
  ["input", "card", 3],
  ["ring", "background", 3],
  ["ring", "muted", 3],
];
for (const [fg, bg, minimum] of pairs) {
  const a = luminance(tokens[fg]),
    b = luminance(tokens[bg]);
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  console.log(`${fg} / ${bg}: ${ratio.toFixed(2)}:1 (minimum ${minimum})`);
  assert.ok(ratio >= minimum, `${fg} on ${bg} fails contrast`);
}
