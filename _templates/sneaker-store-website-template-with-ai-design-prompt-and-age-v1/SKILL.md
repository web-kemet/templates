---
name: sneaker-store-website-template
description: A finished design to build from: one-page website for an independent streetwear and sneaker shop with a product drop, repairs and stores. One HTML file with CSS scroll animations and no libraries, plus a GSAP build of the same page. Use when the user wants a sneaker store website or landing page and a designed starting point rather than a page from scratch.
---

# Sneaker store website template

This folder is a finished one-page website, ready to become a real site:

- `index.html`: the page in HTML and CSS, scroll animations with no JavaScript libraries.
- `index.gsap.html`: the same page built with GSAP, ScrollTrigger and Lenis (scroll motion in Firefox too). Use one of the two, not both.
- `AGENTS.md`: what to keep (ids, classes and attributes the motion reads), every placeholder, the button targets and the facts to ask the owner for.
- `DESIGN.md`: colours, fonts, spacing and motion of this design.
- `CREDITS.md` and `LICENSE`: photo credits and the MIT license.

Sections: drop, lookbook, wear test, repair, stores, club, faq, contact.

## Steps

1. Copy `index.html` (or `index.gsap.html`) into the project, with `CREDITS.md` and `LICENSE`.
2. Read `AGENTS.md` before the first edit and keep everything it lists under Keep.
3. Ask the owner for the facts listed in `AGENTS.md`; never invent prices, reviews, addresses or contacts. Replace every `data-8b-placeholder` and remove the attribute.
4. Keep the design system in `DESIGN.md`: change words and photos, not the colours, fonts or motion.
5. Connect the form (Formspree or Netlify Forms) or remove it, as `AGENTS.md` describes.
6. Check the page at 1440 and 390 px wide, and with reduced motion.

## Prompt for the coding agent

Read AGENTS.md, then edit index.html. Make this the site for <my shop: name, city, the current drop with name, price, pair count, sizes and release date, look prices, repair terms, two store addresses and hours, run club time, shipping and returns, contacts>. Replace the euro prices, Porto and Rotterdam details and VAT line first. Motion is CSS scroll-driven animation plus the inline motion kit: keep the gate script, ids, data-8b-section, data-8b-motion, data-8b-items and the selectors AGENTS.md lists; add no animation library. Never invent prices, hours or addresses; ask me.

## Design prompt for other tools

Build a one page website for an independent streetwear and sneaker shop with two stores,. Sections in order: top bar, one numbered product drop with specs and price, a lookbook of five priced looks, a wear test log, a free three step repair service, two store cards with hours, a Saturday run club, a short FAQ, a contact form, footer. Type: Schibsted Grotesk semibold uppercase for every heading, the price and the logo, Host Grotesk for body text, tables, buttons and small labels. Colours: #f4f7ec page ground, #121411 text and the two dark rounded panels (run club and footer), #c6ef4e lime only on buttons, badges and run paces, #ffffff cards and fields, #cfd6c3 dashed rules. Put facts on dashed rules, not in boxes. Avoid shadows, gradients, stock icons, a product grid, a centered hero with two buttons and a third typeface. Motion idea: things arrive from scattered to ordered, so the drop photo assembles from tiles and the repair cards spread from a pile. Build it with CSS scroll-driven animations and a little inline script, no animation library; without support or with reduced motion, show the finished static layout. One primary action: the drop reminder button on the first screen, leading to the contact form. Copy is short and concrete. Ask me for the drop name, price, sizes, release date, look prices, addresses, hours and contacts; never invent them, leave placeholders and list every one at the end. Acceptance: no console errors, works at 390 px with 44 px tap targets, keyboard focus visible.

Made by 8B (https://8b.com/). Template page: https://8b.com/templates/strade/ Source: https://github.com/8bsite/sneaker-store-website-template
