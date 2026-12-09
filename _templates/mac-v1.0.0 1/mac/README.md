# MAC — Digital Marketing Agency Landing Page

MAC is a clean, modern landing page template for digital marketing, SEO and creative agencies. It is built with
[Astro](https://astro.build), [Hummingbird UI](https://hummingbirdui.com) and [Tailwind CSS](https://tailwindcss.com).

## Features

- **Landing page**: hero with stats, about and "How we work" video, filterable case-study slider, testimonials,
  FAQ accordion, blog/services cards, call to action and footer.
- **404 page** in the same style.
- **Fully responsive**, from phones to wide screens.
- **Fast**: static output, optimized responsive images (`astro:assets`), almost no JavaScript.
- **Interactive**: dropdown navigation, mobile menu, video modal, case-study filter with drag-to-scroll,
  testimonial slider, FAQ accordion, scroll reveal (respects reduced motion).
- **Easy to customize**: all content lives in one data file, and the look is driven by Hummingbird theme variables.

## Quick start

Requires Node.js 20.19+ (or 22.12+) and pnpm (npm or yarn also work).

```bash
pnpm install
pnpm dev        # http://localhost:4321
pnpm build      # static site in dist/
pnpm preview    # preview the production build
```

Upload the contents of `dist/` to any static host (Netlify, Vercel, GitHub Pages, S3, your own server …).

## Project structure

```
public/images/           backgrounds, logo, brand logos (served as-is)
src/
  assets/photos/         photos — resized and converted to WebP at build time
  components/            one component per section (Header, Hero, About, CaseStudies, …) + Icon, Logo
  data/site.ts           all text content: navigation, cases, testimonials, FAQs, posts, footer, video URL
  data/icons.ts          SVG icons (Lucide + Font Awesome)
  layouts/Layout.astro   page shell: <head>, header, footer, scripts
  pages/                 index.astro, 404.astro
  scripts/main.ts        small interactions (reveal, video, case filter/slider, testimonials)
  styles/global.css      theme (colors, font, buttons, accordion, …)
```

## Customizing

- **Content**: edit `src/data/site.ts`. Case studies, testimonials, FAQs and posts are plain arrays — add or remove
  items and the page follows.
- **Video**: set `video` in `src/data/site.ts` to your YouTube embed URL.
- **Colors and font**: change the variables in the `@theme` block of `src/styles/global.css`, e.g.
  `--color-primary` (the lime green), `--text-color-default`, `--background-color-default`, `--font-sans`.
  Every component picks them up.
- **Components**: buttons, dropdowns, accordion and modal are Hummingbird components, re-styled through their
  CSS variables in `global.css`. See the [Hummingbird docs](https://hummingbirdui.com/docs) for all options.
- **Icons**: add an icon's SVG markup to `src/data/icons.ts`, then use `<Icon name="…" />`.
- **Photos**: replace the files in `src/assets/photos/` (keep the names or update the imports in `site.ts`).

## Credits

- Design by Shahab Aslam Paracha
- [Hummingbird UI](https://hummingbirdui.com) — MIT
- [Astro](https://astro.build) — MIT
- [Tailwind CSS](https://tailwindcss.com) — MIT
- [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) — SIL Open Font License
- Icons: [Lucide](https://lucide.dev) — ISC, [Font Awesome Free](https://fontawesome.com) — CC BY 4.0
- Photos: [Unsplash](https://unsplash.com) — Unsplash License (photos by Unsplash contributors:
  `1600880292203-757bb62b4baf`, `1522071820081-009f0129c71c`, `1559028012-481c04fa702d`, `1551288049-bebda4e38f71`,
  `1586717791821-3f44a563fa4c`, `1561070791-2526d30994b5`, `1581291518857-4e27b48ff24e`, `1460925895917-afdab827c52f`,
  `1438761681033-6461ffad8d80`, `1494790108377-be9c29b29330`, `1500648767791-00dcc994a43e`,
  `1507003211169-0a1dd7228f2d`, `1534528741775-53994a69daeb`, `1472099645785-5658abf4ff4e`)

Made with ♥ by [ThemeWagon](https://themewagon.com).

## License

MIT — see [LICENSE](LICENSE).
