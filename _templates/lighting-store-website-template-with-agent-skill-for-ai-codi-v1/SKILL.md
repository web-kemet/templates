---
name: lighting-store-website-template
description: A finished design to build from: one-page website for a lighting shop and showroom that sells lamps, draws lighting plans and repairs old lamps. One HTML file with CSS scroll animations and no libraries, plus a GSAP build of the same page. Use when the user wants a lighting store website or landing page and a designed starting point rather than a page from scratch.
---

# Lighting store website template

This folder is a finished one-page website, ready to become a real site:

- `index.html`: the page in HTML and CSS, scroll animations with no JavaScript libraries.
- `index.gsap.html`: the same page built with GSAP, ScrollTrigger and Lenis (scroll motion in Firefox too). Use one of the two, not both.
- `AGENTS.md`: what to keep (ids, classes and attributes the motion reads), every placeholder, the button targets and the facts to ask the owner for.
- `DESIGN.md`: colours, fonts, spacing and motion of this design.
- `CREDITS.md` and `LICENSE`: photo credits and the MIT license.

Sections: opening, rooms, collection, plans, makers, try, repairs, faq, thursdays, contact.

## Steps

1. Copy `index.html` (or `index.gsap.html`) into the project, with `CREDITS.md` and `LICENSE`.
2. Read `AGENTS.md` before the first edit and keep everything it lists under Keep.
3. Ask the owner for the facts listed in `AGENTS.md`; never invent prices, reviews, addresses or contacts. Replace every `data-8b-placeholder` and remove the attribute.
4. Keep the design system in `DESIGN.md`: change words and photos, not the colours, fonts or motion.
5. Connect the form (Formspree or Netlify Forms) or remove it, as `AGENTS.md` describes.
6. Check the page at 1440 and 390 px wide, and with reduced motion.

## Prompt for the coding agent

Read AGENTS.md, then edit index.html. Make this the site for <my shop: name, address, hours, lamp prices, makers, delivery, returns, plan, loan and repair terms, contacts>. Replace first the shop name, the six lamp prices, ten workshops and Glasgow details; set the footer wordmark's --len to the new name's length. Motion is CSS scroll-driven animation plus the inline kit: keep the gate script in the head, the section ids, data-8b-section, data-8b-motion and data-8b-items; add no animation library. Never invent prices, makers, hours or contacts; ask me.

## Design prompt for other tools

Build a one-page website for a lighting store that sells lamps, draws lighting plans and repairs old lamps, for homeowners choosing light for a room. Section order: top bar; a dark first screen with a photo and three service columns; six rooms in one sideways track; a priced lamp list with one photo frame beside it; lighting plans; the makers list; a weekend loan of three days; repairs in four steps; questions; a late-opening night; contact; footer. Type: Geist only, light headings, regular body, bold wordmarks, with makers' names and the footer mark thickening on scroll. Colours: grey #ececec ground, ink #121212 text and dark sections, white #ffffff, one yellow #ffd000 reserved for the light, mid grey #555555 for notes. Motion idea: yellow means light, so photos switch from dim grey to colour and yellow bars and lines draw as each lamp or step is reached. Build it with CSS scroll-driven animations, no animation library; without support or with reduced motion, show the finished static page. Layout: three columns divided by hairline rules, no cards with shadows. No purple gradient, no three icon cards, no centred hero with two buttons, no second accent colour. Copy: short and concrete. Ask for lamp prices, workshop names, hours, address, delivery, returns, loan and repair terms, and never invent them; leave marked placeholders. One primary action, visiting the showroom, repeated in the top bar, the loan and the contact. Checks: no console errors, no horizontal scroll at 390 px, tap targets at least 44 px, visible keyboard focus, and list every placeholder you left.

Made by 8B (https://8b.com/). Template page: https://8b.com/templates/glim/ Source: https://github.com/8bsite/lighting-store-website-template
