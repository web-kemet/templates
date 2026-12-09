---
name: outdoor-gear-rental-website-template
description: A finished design to build from: one-page website for an outdoor kit hire shop that rents tents, packs and boots by the night. One HTML file with CSS scroll animations and no libraries, plus a GSAP build of the same page. Use when the user wants an outdoor gear rental website or landing page and a designed starting point rather than a page from scratch.
---

# Outdoor gear rental website template

This folder is a finished one-page website, ready to become a real site:

- `index.html`: the page in HTML and CSS, scroll animations with no JavaScript libraries.
- `index.gsap.html`: the same page built with GSAP, ScrollTrigger and Lenis (scroll motion in Firefox too). Use one of the two, not both.
- `AGENTS.md`: what to keep (ids, classes and attributes the motion reads), every placeholder, the button targets and the facts to ask the owner for.
- `DESIGN.md`: colours, fonts, spacing and motion of this design.
- `CREDITS.md` and `LICENSE`: photo credits and the MIT license.

Sections: opening, kit, packs, how, fitting, care, routes, trips, faq, visit.

## Steps

1. Copy `index.html` (or `index.gsap.html`) into the project, with `CREDITS.md` and `LICENSE`.
2. Read `AGENTS.md` before the first edit and keep everything it lists under Keep.
3. Ask the owner for the facts listed in `AGENTS.md`; never invent prices, reviews, addresses or contacts. Replace every `data-8b-placeholder` and remove the attribute.
4. Keep the design system in `DESIGN.md`: change words and photos, not the colours, fonts or motion.
5. Connect the form (Formspree or Netlify Forms) or remove it, as `AGENTS.md` describes.
6. Check the page at 1440 and 390 px wide, and with reduced motion.

## Prompt for the coding agent

Read AGENTS.md, then edit index.html. Make this the site for <my hire shop: name, town, shelves of kit with nightly prices, ready packs with prices for 2 nights, 3 nights and a week, hire terms, deposit and damage rules, delivery area, hours, phone, email, company number>. Motion is CSS scroll-driven animation plus the inline motion kit: keep the gate script, the classes and data-8b attributes AGENTS.md lists and each pack's three data-price values; add no library. Never invent prices, terms, routes, reviews or contacts; ask me.

## Design prompt for other tools

Build a one page website for a shop that hires out tents, packs and boots by the night, with openly priced kit. Sections in order: nav bar, opening, priced kit shelves with a sticky shelf index, four ready packs with a nights switch, how hire works, fitting, care, route table, customer trips, FAQ, visit card, footer. Type: National Park in light, tight sentence case for headings, Golos Text for body text, prices, labels and fields. Colours: #ecf1f5 pale ground, #06132e navy for text, the packs band and the footer, #2b3bff blue only for prices, ticks, hover fills and focus, #b4ddf8 pale blue for the care section, #ffffff cards. Round every corner: pills for controls, 28px for cards and photos. Avoid gradients, glows, stock icons, a centered hero with two buttons and a blue band. Motion idea: gear coming into place, so cards start tilted or stacked and settle as you scroll, and the packs spread from one pile; build it with CSS scroll-driven animations, no animation library, and turn it off without support or under prefers-reduced-motion. One primary action, Book kit, in the nav bar and on the kit cards, all leading to the visit card. Copy is short and concrete. Ask me for shelf prices, pack contents, hire terms, delivery area, hours, routes and the company details; never invent them, leave placeholders and list every one at the end. Acceptance: no console errors, shelf index becomes a pill bar and layout holds at 390 px, keyboard focus visible with a blue outline.

Made by 8B (https://8b.com/). Template page: https://8b.com/templates/kitfell/ Source: https://github.com/8bsite/outdoor-gear-rental-website-template
