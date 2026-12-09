---
name: football-club-website-template
description: A finished design to build from: one-page website for a volunteer-run youth football club, for parents looking for a team. One HTML file with CSS scroll animations and no libraries, plus a GSAP build of the same page. Use when the user wants a football club website or landing page and a designed starting point rather than a page from scratch.
---

# Football club website template

This folder is a finished one-page website, ready to become a real site:

- `index.html`: the page in HTML and CSS, scroll animations with no JavaScript libraries.
- `index.gsap.html`: the same page built with GSAP, ScrollTrigger and Lenis (scroll motion in Firefox too). Use one of the two, not both.
- `AGENTS.md`: what to keep (ids, classes and attributes the motion reads), every placeholder, the button targets and the facts to ask the owner for.
- `DESIGN.md`: colours, fonts, spacing and motion of this design.
- `CREDITS.md` and `LICENSE`: photo credits and the MIT license.

Sections: opening, squads, week, promises, fixtures, coaches, join, voices, fees, faq, contact.

## Steps

1. Copy `index.html` (or `index.gsap.html`) into the project, with `CREDITS.md` and `LICENSE`.
2. Read `AGENTS.md` before the first edit and keep everything it lists under Keep.
3. Ask the owner for the facts listed in `AGENTS.md`; never invent prices, reviews, addresses or contacts. Replace every `data-8b-placeholder` and remove the attribute.
4. Keep the design system in `DESIGN.md`: change words and photos, not the colours, fonts or motion.
5. Connect the form (Formspree or Netlify Forms) or remove it, as `AGENTS.md` describes.
6. Check the page at 1440 and 390 px wide, and with reduced motion.

## Prompt for the coding agent

Read AGENTS.md, then edit index.html. Make this the site for <my club: sport, squads with ages and training days, weekly programme, promises, fixtures, coaches with badges, joining steps, fees and bursary, ground, hours, contacts>. Replace the club name first; set each --len value to its line's character count. Motion is CSS scroll-driven animation plus the inline motion kit: keep the gate script, the classes and data-8b attributes AGENTS.md lists and four promise lines; add no animation library. Never invent fees, dates, badges, safeguarding claims, names or contacts; ask me.

## Design prompt for other tools

Build a one page website for a volunteer run youth football club, written for parents who want plain answers. Sections in order: nav bar, opening, age group squads, a week of training days, club promises, weekend fixtures table, coaches, how to join in steps, parent quotes, three fee tiers with a bursary, FAQ, free session booking form, footer. Type: Pliant for headings, heavy, wide and uppercase, Reddit Sans for body text, labels, tables and fields. Colours: #141414 black sections and text, #ff4d1f signal orange as the single accent, #ece6d8 cream, #f6f3ec page ground, #5c5a55 grey for intros and table heads. Let black, orange and cream alternate as whole section fields, with poster size capital headings. Form fields have a bottom rule only, no boxes. Avoid a purple gradient, three icon cards, a centered hero with two buttons, shadows, stock icons, thin weights and a third typeface. Motion idea: colour fields and poster lines move into place as you scroll, and the squad cards are dealt from one pile into a row; build it with CSS scroll-driven animations, no animation library, and show a plain stacked page without support or with reduced motion. One primary action, a free session, in the nav bar, the opening and the form. Copy is short and plain. Ask me for club name, town, squads with ages and days, fixtures, coaches, fees, bursary terms, ground and hours; never invent them or claims about safeguarding, leave placeholders and list them. Acceptance: no console errors, phone menu and layout work at 390 px, keyboard focus visible.

Made by 8B (https://8b.com/). Template page: https://8b.com/templates/kilnfield/ Source: https://github.com/8bsite/football-club-website-template
