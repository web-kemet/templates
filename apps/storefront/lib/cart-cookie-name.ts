/** Separate namespace avoids collisions with legacy unpartitioned preview cookies. */
export function cartCookieName(embeddedPreview: boolean) {
  return embeddedPreview ? "bubbles-cart-preview" : "bubbles-cart";
}
