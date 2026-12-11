# Milestone 2 — taste-skill gate report

**GATE: OPEN — 61 findings. No waivers. Not a PASS.**

Target: `http://127.0.0.1:3000/en/dev/components`, production build of the shared workbench; app root `apps/storefront`. Upstream gate/checkers were not modified. Chromium from the npm-distributed test browser supplies the sandbox browser; its bundled Linux libraries are in the temporary runtime.

The first quick attempt could not reach the dev server. One subsequent full run also could not connect, then a production-server run produced 66 findings. After shared-component corrections (visible field labels, stronger secondary text contrast, a unified primary button, grid shrink behavior, common split alignment and a React word-highlight implementation), the final run inspected the updated production page and reported the findings below. The gate has used its configured rounds; this report preserves the open result rather than resetting it or manufacturing a pass.

## Follow-up scope

- Real design work remains: screen heights/section boundaries, aligned content edges, navigation geometry, heading hierarchy and full-page keyboard focus visibility.
- The component workbench has intentional controls and a scrollable semantic table. Its layout is not a public landing page; findings about UI internals, its compact footer and table need individual review, not blanket dismissal.
- The React word-highlight actually runs through Motion's scroll progress; the checker specifically expects the skill's `assets/moments/...` loader and does not recognize this port. The same applies to parts of its expected hero entrance protocol. Integration needs an explicit resolution before claiming gate compliance.
- Passing Playwright interactions, computed contrast and axe scans does not supersede the taste-skill gate. The merchant page and Arabic variant must also receive final visual-gate review after resolving the shared design.
- No `GATE: PASS`, Lighthouse scores, production storefront, payment flow or compliance status is claimed here. Milestone 3 has not started.

## Full final output

```text
gate: checking http://127.0.0.1:3000/en/dev/components (software); this takes a few minutes on a CPU Chrome
gate: rounds used up; 61 FAIL open
  FAIL nav              header.sticky.top-0 > div.wrap.flex > a.flex.min-h-11 "bubbles Design room"  [1440]
       nav link wraps to a second line
       fix: make the nav one bar from the content's left edge to its right edge, with every link and action inside it
  FAIL no-visual        main#main > section.hero.flex "The bubbles design system."  [1440, 390]
       no picture, effect or mock in this section; a feature section needs a visual
       fix: give the section a visual: a UI fragment on a ground, real icons, or a photograph that fits
  FAIL no-visual        section#components "Shared components."  [1440, 390]
       no picture, effect or mock in this section; a feature section needs a visual
       fix: give the section a visual: a UI fragment on a ground, real icons, or a photograph that fits
  FAIL card-family      div.wrap > div.grid.items-start > div:nth-of-type(2) > div.app-frame.flex "A little care,   [1440, 390]
       4 cards of one kind (.flex-col) set their titles in 2 faces: gambarino (1, like "A little care, every day"), satoshi (2, like "Actions & feedback")
       fix: draw one card part one way: one fill and one title face for every card of a kind (one featured card may differ)
  FAIL cta              section#foundations "Colour, type and direction."  [1440, 390]
       the last section before the footer ends with no button
       fix: add the action: a button in the hero, one on every priced item, one in the closing section
  FAIL copy-headings    div:nth-of-type(2) > div.app-frame.flex > div.py-8 > h2.editorial.text-4xl "A little care,  [1440]
       "A little care, every day." names no product, part, place or section (7 headings like it; at most one brand line per page) (and 6 more like it: "Actions & feedback", "Fields & validation", "Table & navigation", "Disclosu
       fix: name the thing in every heading: the product, a part, the place or a section noun
  FAIL effect-kind      section#foundations  [1440]
       1 [data-moment] mark that never runs: word-highlight on section#foundations (assets/moments/word-highlight/moment.js was never loaded); a moment is judged as one only when it runs
       fix: load assets/moments/moments.js (system.js does it for a page with [data-moment]) and keep the dealt id, or take the data-moment mark off the section
  FAIL focus-visible    div.flex.min-w-0:nth-of-type(1) > div.flex.min-w-0:nth-of-type(2) > div.flex.flex-wrap:nth  [1440]
       Tab stop 11, button "Primary action": the focus lands on something you cannot see
       fix: keep the kit's ring (system.css :focus-visible, 2px in --action, there at once); a control that hides itself shows on focus
  FAIL focus-visible    div.flex.min-w-0 > form.grid.gap-5 > div.grid.gap-2:nth-of-type(1) > input.min-h-12.w-full  [1440]
       Tab stop 13, input "": the focus lands on something you cannot see
       fix: keep the kit's ring (system.css :focus-visible, 2px in --action, there at once); a control that hides itself shows on focus
  FAIL focus-visible    div.grid.gap-10:nth-of-type(3) > div.border-t.pt-6:nth-of-type(2) > div.flex.min-w-0 > a.u  [1440]
       Tab stop 23, a "Design room": the focus lands on something you cannot see
       fix: keep the kit's ring (system.css :focus-visible, 2px in --action, there at once); a control that hides itself shows on focus
  FAIL hero-enter       main#main > section.hero.flex  [1440]
       the hero does not enter on load: no head line setting html.m-enter (motion.md, The hero's entrance)
       fix: put data-enter on the hero <section> and keep the head line from starter.html that sets html.m-enter
  FAIL hero-screen      main#main > section.hero.flex "Interface previewThe bubbles design syst"  [1440]
       the hero ends at 932px on a 900px screen, 32px below the fold: it ends at the fold, 1px either way (SR-1)
       fix: make the hero exactly one screen (height: 100svh, its content fitted inside), never taller or shorter
  FAIL section-height   div:nth-of-type(2) > footer.border-t.py-8 "bubbles — a customizable commerce founda"  [1440]
       the section is 85px tall (0.1 screens), 815px short of one screen (900px): every section after the hero is one screen or two, 2px either way (SR-2)
       fix: set the section to one screen or two (height: calc(var(--h,1) * 100vh), --h 1 or 2) and cut or split its content to fit
  FAIL section-height (screen-height) section#components "Shared components.Real controls, not a s"  [1440, 390]
       the section is 955px tall (1.1 screens), 55px over one screen (900px): every section after the hero is one screen or two, 2px either way (SR-2)
       fix: set the section to one screen or two (height: calc(var(--h,1) * 100vh), --h 1 or 2) and cut or split its content to fit
  FAIL section-height   main#main > section.hero.flex "Interface previewThe bubbles design syst"  [1440]
       the section starts at 89px, 89px below the screen grid (0 x 900px): sections start on whole screens (SR-2)
       fix: make every section above it exactly one or two screens tall, so this one starts on a whole screen
  FAIL section-height   section#foundations "Colour, type and direction.A warm neutra"  [1440]
       the section starts at 1887px, 87px below the screen grid (2 x 900px): sections start on whole screens (SR-2)
       fix: make every section above it exactly one or two screens tall, so this one starts on a whole screen
  FAIL one-section      div:nth-of-type(2) > footer.border-t.py-8 "bubbles — a customizable commerce founda"  [1440]
       the screen at scroll 1972px (the top of section 4) shows 85px of section 4 beside section 3: a screen shows one section (another may peek 8px, 24px WARN) (SR-4)
       fix: make each section exactly one screen or two, so a screen shows one section and no neighbour peeks
  FAIL one-section      section#components "Shared components.Real controls, not a s"  [1440]
       the screen at scroll 89px (the top of section 1) shows 57px of section 2 beside section 1: a screen shows one section (another may peek 8px, 24px WARN) (SR-4)
       fix: make each section exactly one screen or two, so a screen shows one section and no neighbour peeks
  FAIL one-heading      div:nth-of-type(2) > div.app-frame.flex > div.py-8 > h2.editorial.text-4xl "A little care,  [1440]
       the hero holds an h2 (1): its heading is the h1, and an h2 opens the next section (SR-5)
       fix: give each section one h2, first in its .wrap, and the hero only its h1
  FAIL container-edges  header.sticky.top-0 "bubblesDesign roomComponentsFoundationsا"  [1440]
       the nav's content runs 48px from the left and 48px from the right: the margin is 64-120px at 1440px (one container, equal margins, 2px either way) (SR-6)
       fix: use one container on every section and the nav (.wrap): one margin left and right, 64-120px on a desktop, 16-24px on a phone
  FAIL container-edges  main#main > section.hero.flex "Interface previewThe bubbles design syst"  [1440]
       the content of section 1 runs 48px from the left and 48px from the right: the margin is 64-120px at 1440px (one container, equal margins, 2px either way) (SR-6)
       fix: use one container on every section and the nav (.wrap): one margin left and right, 64-120px on a desktop, 16-24px on a phone
  FAIL container-edges  section#components "Shared components.Real controls, not a s"  [1440]
       the content of section 2 runs 48px from the left and 48px from the right: the margin is 64-120px at 1440px (one container, equal margins, 2px either way) (and 2 more like it: "Colour, type and directi", "bubbles — a cust
       fix: use one container on every section and the nav (.wrap): one margin left and right, 64-120px on a desktop, 16-24px on a phone
  FAIL container-edges  a.skip-link "Skip to content"  [1440]
       a <a> at the top of the page, outside header.nav, main, footer.closing and nav.actionbar (SR-6)
       fix: build the page as header.nav, a main of sections (each one in-flow .wrap plus background layers) and footer.closing
  FAIL container-edges  div:nth-of-type(2) "Interface previewThe bubbles design syst"  [1440]
       a <div> at the top of the page, outside header.nav, main, footer.closing and nav.actionbar (and 1 more like it: "Interface previewThe bub") (SR-6)
       fix: build the page as header.nav, a main of sections (each one in-flow .wrap plus background layers) and footer.closing
  FAIL container-edges  div:nth-of-type(2) > div.app-frame.flex > div.py-8 > h2.editorial.text-4xl "A little care,  [1440]
       the h2 starts 740px right of the container's left: every h1 and h2 starts on it, 2px either way (SR-6)
       fix: start the text on the container's left, or on the one split line every split shares
  FAIL container-edges  div:nth-of-type(1) > div.flex.min-w-0 > div.flex.items-center > p.text-sm.text-brand-stron  [1440]
       1 text block starts on a left line at x 92, 44px from the container's left: text starts on the container's left, or on one split line (x 618, 732, 846) (SR-6)
       fix: start the text on the container's left, or on the one split line every split shares
  FAIL row-lines        main#main > section.hero.flex > div.wrap > div.grid.items-start "Interface previewThe bubb  [1440]
       a row of 2 items: its items are 647/715px tall, not one height (2px either way) (SR-7)
       fix: start the row's first item on the container's left line and end its last on the right line, every item one height
  FAIL split-pair       section#components > div.wrap > div.mb-14.grid "Shared components.Real controls, not a s"  [1440]
       the split's columns are off the page's one pair of lines: its right column starts at x 748, on none of the split lines 618 (k=5), 732 (k=6), 846 (k=7) (SR-8)
       fix: start every split's right column on one shared line (wrap.left + k x (width + 24) / 12, k 5, 6 or 7; 6 on a place page) and end the left one 24px before it
  FAIL split-pair       section#foundations > div.wrap > div.flex.min-w-0 > div.grid.gap-6 "Colour, type and direc  [1440]
       the split's columns are off the page's one pair of lines: its right column starts at x 748, on none of the split lines 618 (k=5), 732 (k=6), 846 (k=7) (SR-8)
       fix: start every split's right column on one shared line (wrap.left + k x (width + 24) / 12, k 5, 6 or 7; 6 on a place page) and end the left one 24px before it
  FAIL fold-cut         div:nth-of-type(2) > div.app-frame.flex > div.py-8 > h2.editorial.text-4xl "A little care,  [390]
       a 36px line is sliced by the bottom of the first screen (45px of it below the fold)
       fix: size the hero so the heading ends above the fold, or starts below it
  FAIL edge-right       section.hero.flex div "Interface previewThe bubbles des"  [1440]
       ends at x 692; the right line is 1392
       fix: end it on the .wrap right line
  FAIL edge-left        section.hero.flex p.text-sm.text-brand-strong "Interface preview"  [1440, 390]
       starts at x 92; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        section.hero.flex div "Interactive specimenb.A little c"  [1440]
       starts at x 748; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #components p.text-muted-foreground.max-w-lg "Real controls, not a screenshot."  [1440]
       starts at x 748; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-right       #components div.flex.min-w-0 "01Actions & feedbackPrimary acti"  [1440]
       ends at x 692; the right line is 1392
       fix: end it on the .wrap right line
  FAIL edge-left        #components h3.text-lg.font-medium "Actions & feedback"  [1440, 390]
       starts at x 73; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-right       #components input.min-h-12.w-full  [1440]
       ends at x 692; the right line is 1392
       fix: end it on the .wrap right line
  FAIL edge-left        #components p.text-sm.text-muted-foreground "Preview only. These details are "  [1440]
       starts at x 203; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-right       #components div.min-h-7.text-sm  [1440]
       ends at x 692; the right line is 1392
       fix: end it on the .wrap right line
  FAIL edge-left        #components div.flex.min-w-0 "02Table & navigationFind an exam"  [1440]
       starts at x 748; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #components h3.text-lg.font-medium "Table & navigation"  [1440, 390]
       starts at x 776; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #components div.grid.gap-2 "Find an example product"  [1440]
       starts at x 748; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #components label.text-sm.font-medium "Find an example product"  [1440]
       starts at x 748; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #components div.relative  [1440]
       starts at x 748; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-right       #components div.relative  [1440]
       ends at x 1220; the right line is 1392
       fix: end it on the .wrap right line
  FAIL edge-left        #components div.grid.gap-2 "StateAll statesPublishedDraft"  [1440]
       starts at x 1232; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #components label.text-sm.font-medium "State"  [1440]
       starts at x 1232; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #components select.min-h-12.w-full "All statesPublishedDraft"  [1440]
       starts at x 1232; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #components table.w-full.min-w-[28rem] "Table & navigationProductStateOl"  [1440]
       starts at x 749; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #components p.text-sm.text-muted-foreground "Example product rows, not a live"  [1440]
       starts at x 1079; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #components h3.text-lg.font-medium "Disclosure & structure"  [1440]
       starts at x 748; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #components h3 "Is this connected to the shop?"  [1440]
       starts at x 748; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #components h3 "Does it work in Arabic?"  [1440]
       starts at x 748; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #foundations p.max-w-lg.text-lg "A warm neutral palette, one purp"  [1440]
       starts at x 748; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #foundations div.border-t.pt-6 "Locale-aware formattingCurrency "  [1440]
       starts at x 748; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #foundations h3.text-lg.font-medium "Locale-aware formatting"  [1440]
       starts at x 748; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        #foundations dl.grid.gap-5 "Currency exampleSAR 25.00Date ex"  [1440]
       starts at x 748; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL edge-left        footer.border-t.py-8 p.text-sm.text-muted-foreground "Development preview. Final media"  [1440]
       starts at x 967; the lines are 48 and the column starts
       fix: start it on the .wrap left line
  FAIL screen-short     section.hero.flex section.hero.flex "Interface previewThe bubbles des"  [1440]
       843px tall; one screen under the nav is 900px
       fix: make the section one full screen (--h: 1, layout-v4.md section 2)
  FAIL hero-fold        section.hero.flex section.hero.flex "Interface previewThe bubbles des"  [1440, 390]
       starts at y 89, not under the nav
       fix: the hero fills the first screen alone, its button inside it
  FAIL bleed-one-side   #components table.w-full.min-w-[28rem] "Table & navigationProductStateOl"  [390]
       runs from x 25 out to the right viewport edge; the left side stays at 24
       fix: bleed the visual to both edges or keep it on the .wrap lines
  10 WARN (not blocking), first: nav header.sticky.top-0 > div.wrap.flex > di; no-visual section#foundations "Colour, type and di; copy-buttons div.app-frame.flex > div.rounded-lg.bord; copy-actions (the page); nav-family header.sticky.top-0
Stop fixing: put these open FAILs and the waivers in your report, then finish.
GATE: OPEN 61 (rounds used up)

```
