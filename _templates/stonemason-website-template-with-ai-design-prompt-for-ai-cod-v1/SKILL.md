---
name: stonemason-website-template
description: A finished design to build from: one-page website for a stonemasonry yard or restoration craft business, for clients who commission repairs, new stonework and lettering. One HTML file with CSS scroll animations and no libraries, plus a GSAP build of the same page. Use when the user wants a stonemason website or landing page and a designed starting point rather than a page from scratch.
---

# Stonemason website template

This folder is a finished one-page website, ready to become a real site:

- `index.html`: the page in HTML and CSS, scroll animations with no JavaScript libraries.
- `index.gsap.html`: the same page built with GSAP, ScrollTrigger and Lenis (scroll motion in Firefox too). Use one of the two, not both.
- `AGENTS.md`: what to keep (ids, classes and attributes the motion reads), every placeholder, the button targets and the facts to ask the owner for.
- `DESIGN.md`: colours, fonts, spacing and motion of this design.
- `CREDITS.md` and `LICENSE`: photo credits and the MIT license.

Sections: opening, trades, stones, banker, masons, work, lettering, lime, reviews, faq, contact.

## Steps

1. Copy `index.html` (or `index.gsap.html`) into the project, with `CREDITS.md` and `LICENSE`.
2. Read `AGENTS.md` before the first edit and keep everything it lists under Keep.
3. Ask the owner for the facts listed in `AGENTS.md`; never invent prices, reviews, addresses or contacts. Replace every `data-8b-placeholder` and remove the attribute.
4. Keep the design system in `DESIGN.md`: change words and photos, not the colours, fonts or motion.
5. Connect the form (Formspree or Netlify Forms) or remove it, as `AGENTS.md` describes.
6. Check the page at 1440 and 390 px wide, and with reduced motion.

## Prompt for the coding agent

Read AGENTS.md, then edit index.html. Make this the site for <my stonemasonry yard: name, town, trades, stones cut, how a job runs, team and roles, recent jobs, lettering prices, area covered, hours, phone, email, company number>. Replace first the name, Corsham details, stones, masons, jobs, prices and client quotes. Keep the ids and classes AGENTS.md lists, the gate script, the data-8b attributes, three trade panels, the SVG mark paths and the footer wordmark's len; add no animation library. Never invent prices, licences, quotes or contacts; ask me.

## Design prompt for other tools

Build a single-page website for a stonemason yard, in plain HTML, CSS and a little inline JavaScript, with CSS scroll-driven animations, no animation library and no build step. Audience: homeowners, architects and heritage clients who want proof of craft before they ask for a visit. Sections in order: navigation, opening, trades as stacked panels, stones, a four-step process, masons with a drawn mark each, recent jobs, lettering prices, lime, client quotes, questions, contact form, footer with a large wordmark. Type: Host Grotesk, medium weight with tight tracking, for headings, body and buttons; Source Serif 4 only for the lettering inscription and client quotes. Colours: near-black #0e100e page ground, light grey #e7e7e5 panels with 28px corners and a 10px gap, ink #151614 for text on light panels, pale stone green #d9dcc4 for filled buttons and marks, tan #b39a7f for three small icons. Avoid purple gradients, stock icon grids, a centred hero with two buttons and round avatar testimonials. Motion: one idea, work being cut: panels stack over each other and each mason's mark draws stroke by stroke; without scroll-driven support or under prefers-reduced-motion, show the finished static layout. Copy: plain trade language, short sentences. Ask me for stones, area covered, prices, hours, team names, jobs and company number; never invent them, leave visible placeholders. One primary action, Book a site visit, repeated in the menu, the end of the process and the contact section. Mobile: check at 390 px, tap targets of at least 44 px. Done when: no console errors, keyboard focus is visible and every placeholder is listed.

Made by 8B (https://8b.com/). Template page: https://8b.com/templates/bankermark/ Source: https://github.com/8bsite/stonemason-website-template
