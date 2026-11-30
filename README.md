# Automated Bytes - website redesign

A from-scratch, static, multi-page site for Automated Bytes. Plain HTML +
one shared CSS file + one shared JS file. No framework, no build step -
open any `.html` file directly in a browser, or serve the folder as-is
(e.g. GitHub Pages).

## Structure

```
automatedbytes-website/
├── index.html              Home - hero, three pillars, open-source proof section, CTA
├── services.html           What we do: automation, managed IT, cybersecurity, custom builds
├── projects.html           Health Flare, Inner Flare, Open Health Index (all live/active)
├── security-privacy.html   Security & privacy principles (dedicated, front-and-center page)
├── about.html              Founder-led origin story + background
├── contact.html            mailto: contact (no backend - static site)
├── styles.css              Shared stylesheet: design tokens, layout, components, 3 themes
├── script.js               Shared script: theme toggle + nav current-page marking
├── assets/img/
│   ├── logo.svg                       Brand mark (split gear, dashed arcs)
│   ├── illustration-automation.svg    Home hero
│   ├── illustration-security.svg      Security & Privacy page
│   ├── illustration-people.svg        Home pillar / About page
│   ├── illustration-opensource.svg    Projects page
│   └── CREDITS.md                     Image sourcing notes
└── README.md                this file
```

## Theming

Three modes - Light, Dark, High Contrast - switched via a visible toggle
in the header on every page. Implementation:

- CSS custom properties per mode under `:root`, `[data-theme="dark"]`,
  `[data-theme="contrast"]` in `styles.css`.
- An inline script in each page's `<head>` reads `localStorage` and sets
  `data-theme` on `<html>` **before** the stylesheet paints, to avoid a
  flash of the wrong theme.
- `script.js` builds the three toggle buttons, applies clicks, and
  persists the choice back to `localStorage` (`ab-theme` key).
- High Contrast is a genuinely distinct mode: pure black/white, no
  gradients, thicker (3px) focus outlines, and the highest-contrast
  accent color of the three modes - not a relabeled dark mode.

All three modes were checked against WCAG 2.1 AA contrast minimums
(4.5:1 body text, 3:1 large text/UI elements) using the actual hex
values in `styles.css`.

## Accessibility notes

- Semantic landmarks: `header` / `nav` / `main` / `footer` on every page.
- Visible "Skip to content" link, first focusable element on every page.
- Sticky header stays one row at every width: below 1060px the nav and
  theme toggle fold into a "Menu" button (`aria-expanded`, Escape closes
  it). `scroll-padding-top` tracks the header height, so the skip link,
  anchor jumps and keyboard focus never land underneath it. Without JS
  the nav stays visible and the header isn't sticky on narrow screens.
- Logical heading order (one `h1` per page, `h2`/`h3` nested correctly).
- All interactive elements are native `<a>`/`<button>` elements, reachable
  by keyboard, with a visible `:focus-visible` outline (thicker in
  High Contrast mode).
- Images: decorative logo use has empty `alt=""`; content illustrations
  have descriptive `alt` text.
- No information is conveyed by color alone (status badges on the
  Projects page use text labels, not just color; nav current-page state
  uses `aria-current="page"` plus an underline, not color alone).
- `prefers-reduced-motion` is respected (smooth-scroll and any transition
  durations are collapsed for users who've asked for reduced motion).

## Launch status

All copy and links are confirmed live: the contact email, the
Health Flare / Inner Flare GitHub repos, and the Open Health Index
domain. No outstanding placeholders.

## Design notes

- Colour rule: **orange belongs to the logo.** The amber->orange gradient
  (`#F7941E` -> `#E8590C`) appears on the logo mark and on one swirl per
  page (the hero). Buttons, nav state, the theme toggle, eyebrows, numbers
  and links are neutral ink; `--accent` is used only for link hover and the
  focus ring. Other swirls use `swirl-tone.svg` at low opacity, and all
  swirls are hidden in High Contrast.
- Bands: in Light, full-bleed panels are a warm light band, with one
  `.panel-feature` band per page kept dark for rhythm. Dark and High
  Contrast keep panels dark.
- Logo: `square_logo.png` on light grounds, `square_logo_reversed.png`
  (light "b") on dark; swapped per theme with `.logo-on-light` /
  `.logo-on-dark`. On Home the logo is the hero art.
- Type: Plus Jakarta Sans for headings and UI labels; Atkinson Hyperlegible
  Next for body text at 18px.
- Home (`index.html`) is the one Decide/Learn surface and the only page
  with a hero. The other five pages are informational/Configure-leaning:
  content-first, no feature-tile grids, no icon-topper cards, no fake
  stats, no stock photography.
- Illustrations are original flat-style SVGs in the brand palette (see
  `assets/img/CREDITS.md` for why they're hand-built rather than
  downloaded unDraw files, and how to swap in real unDraw assets later).

## Footer receipt, flow line and calculator

- **Receipt** (footer of every page): third-party requests, cookies and
  page weight are counted live in the visitor's browser by `script.js`
  (Performance API + `document.cookie`); nothing is sent anywhere. The
  static HTML text is the no-JS fallback. The "WCAG 2.1 AA in all three
  themes" line links to the CI check below, so keep that check green.
- **Fonts are self-hosted** (`assets/fonts/`, SIL OFL) so the receipt can
  honestly say 0 third-party requests. Don't re-add Google Fonts or any
  external script without changing the receipt.
- **Flow line**: a decorative SVG drawn down the right-hand gutter as you
  scroll, with a step marker at each section boundary. Built by
  `script.js`; only appears when the gutter is at least 72px wide;
  fully drawn and static with reduced motion; hidden in High Contrast
  and print.
- **Drudgery calculator** (Home): client-side only. The section is
  `hidden` in the HTML and revealed by `script.js`, so no-JS visitors
  never see a dead form. "Email us about this task" builds a `mailto:`
  with their numbers.

## Checks

`npm install && npm run check` runs `scripts/check-site.mjs`: every page
in every theme through axe-core (WCAG 2.1 A/AA) and fails on any
third-party request. The same check runs in GitHub Actions on every push
(`.github/workflows/a11y.yml`). The dev dependencies exist only for this
check; the site itself still has no build step.
