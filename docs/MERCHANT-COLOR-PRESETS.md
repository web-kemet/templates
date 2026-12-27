# Merchant color presets

In **Settings**, a merchant can choose Sea, Midnight or Warm, preview the colors,
customize individual colors and save through the existing authenticated branding
settings action. Controls and guidance are available in English, Arabic and Turkish.

Presets change only the existing six storefront color tokens. They do not replace
the merchant's name, logo, images, contact information, languages or content. These
are color presets for the current storefront layout, not a new multi-layout theme
engine. A custom palette is detected from its actual colors, not a stale preset ID.

All presets pass the existing backend contrast validation. Custom colors still
undergo that same validation. Saving retains optimistic revision conflict checks;
clicking a preset alone does not save. Storefront requests use the existing saved
branding endpoint and color-token mapping; no separate configuration is introduced.

Local tests cover server validation, preservation of identity/assets/revision,
actual component rendering and browser selection/customization/save/revision in
EN/AR/TR, including a 320px layout. Browser transport uses a synthetic authenticated
upstream and is not represented as deployed merchant acceptance. Existing independent
installation tests separately exercise the real authenticated branding API.

This feature does not close outstanding email-provider self-service, payment
live-admission or fiscal issuance work. Merchant credentials are not required to
build or test these controls, and none were requested or used.
