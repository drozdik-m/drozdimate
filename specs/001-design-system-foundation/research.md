# Research: Design System Foundation

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-12-17

Every decision below either follows from the spec and constitution, was checked against a primary
source (npm registry, Base UI docs, the font files), or was approved by the developer on 2026-12-17
(marked **Approved**).

---

## R-01 Package versions and compatibility

**Decision**: Add these packages. Versions are the latest on npm as of 2026-12-17, and every peer
range was checked against the existing Vite 8.2, React 19.2, TypeScript 5.9 and ESLint 10.

| Package | Version | Kind | Notes |
|---|---|---|---|
| `@base-ui/react` | ^1.9.0 (installed as ^1.10.0) | dep | Renamed from `@base-ui-components/react` at 1.0; peers React 17–19. npm resolved the latest 1.x on 2026-12-19 |
| `lucide-react` | ^1.94.0 | dep | **Approved**; ISC license |
| `sass-embedded` | ^1.109.0 | dev | Vite uses it automatically for `.scss`; faster than `sass`. Planned as ^2.1.0, but Vite 8.4.4 declares the peer `sass-embedded ^1.70.0`, so 2.x fails `npm install`. The developer chose the latest 1.x on 2026-12-19 |
| `storybook`, `@storybook/react-vite` | ^11.0.7 | dev | Peer: Vite ^6.3 ‖ ^7 ‖ ^8, TS ^5.9 |
| `@storybook/addon-docs` | ^11.0.7 | dev | MDX foundation pages |
| `@storybook/addon-a11y` | ^11.0.7 | dev | axe-core checks on every story |
| `@storybook/addon-vitest` | ^11.0.7 | dev | Runs stories as Vitest tests; peers Vitest ^4 ‖ ^5 |
| `vitest`, `@vitest/browser-playwright` | ^5.1.2 | dev | Peer: Vite ^6.4 ‖ ^7 ‖ ^8 |
| `playwright` | ^1.66.0 | dev | **Approved**; one-time Chromium download |
| `jsdom` | ^31.3.0 | dev | DOM for the `unit` Vitest project |
| `@testing-library/react` | ^16.3.3 | dev | |
| `@testing-library/user-event` | ^14.6.15 | dev | |
| `@testing-library/jest-dom` | ^8.0.0 | dev | Imported as `@testing-library/jest-dom/vitest` |
| `eslint-plugin-jsx-a11y-x` | ^0.2.1 | dev | **Approved**; see R-14 |
| `eslint-plugin-storybook` | ^11.0.7 | dev | **Approved** |
| `stylelint`, `stylelint-config-standard-scss` | ^18.2.0 / ^18.0.0 | dev | **Approved**; see R-14 |

**Rationale**: Use the newest compatible versions so this foundation does not start on old majors.
Every chosen package declares a peer range that includes the project's current versions.

**Node version** (2026-12-19): jsdom 30+, stylelint 18 and its configs declare Node
`^22.22.2 || ^24.15.0 || >=26.0.0`. jsdom 31 crashes on Node 22.13.0 (its undici needs zstd support).
The developer upgraded Node, and `package.json` `engines.node` is now `^22.22.2 || >=24.15.0`.

**Alternatives considered**: `sass` (pure JS, slower). `@base-ui-components/react` (the old
pre-1.0 package name, stuck at rc.0).

---

## R-02 Headless primitives: Base UI parts per component

**Decision**:

| Component | Base UI part(s) | Notes |
|---|---|---|
| Button | `Button` | `focusableWhenDisabled` + `aria-labelledby` for loading (Base UI "Loading states" guidance) |
| ButtonLink | none (`<a>`) | Base UI: "Links (`<a>`) … should not be rendered as buttons through the `render` prop. If a link needs to look like a button, style the `<a>` element directly." Shares Button's styles. |
| IconButton | `Button` | Square; `label` prop is required and becomes `aria-label` |
| Link | `useRender` | `render` prop lets a router link (TanStack Router later) take the styling |
| Field | `Field.Root/Label/Control/Description/Error` | `Field.Control` renders the text input; also styled `Input` for use outside Field |
| Checkbox | `Checkbox.Root/Indicator` | Inside `Field.Root` + `Field.Label` for label/error association |
| Switch | `Switch.Root/Thumb` | Inside `Field.Root` + `Field.Label` + `Field.Description` |
| Card | `useRender` | No Base UI Card; semantic HTML with a stretched-link pattern for the interactive variant |
| Logo | none | Inline SVG |

**Rationale**: Base UI provides keyboard handling, ARIA wiring and `data-*` state attributes
(`data-disabled`, `data-checked`, `data-indeterminate`, `data-invalid`, `data-focused`, …). Styling
these attributes gives the visual states without custom state code.

**Spec impact**: FR-019 ("renderable as a link while keeping link semantics") is met by a
separate `ButtonLink` component instead of a `render` prop on Button, because Base UI's own docs
advise against rendering links through Button.

---

## R-03 Styling pipeline

**Decision**:

- SCSS through `sass-embedded`, CSS Modules for `*.module.scss` (Vite built-in).
- `css.preprocessorOptions.scss.loadPaths = ['src/styles']`, so component modules write
  `@use 'mixins' as *;` with no relative paths.
- Native CSS nesting as written in the Base UI demos is kept; Sass compiles it.
- Class names inside modules follow Base UI parts in PascalCase (`.Root`, `.Label`, `.Thumb`),
  matching the baseline CSS so diffs against it stay readable.
- `@/` path alias → `src/` (Vite `resolve.alias` + `tsconfig.app.json` `paths`).

**Rationale**: Required by the constitution (SCSS + CSS Modules, no Tailwind, no CSS-in-JS). Load
paths keep imports short and stable when components move.

**Alternatives considered**: Plain CSS with nesting (no mixins, which the constitution requires).
Vanilla Extract (CSS-in-JS, forbidden).

---

## R-04 Token architecture

**Decision**:

- Every runtime design value is a CSS custom property. The files are
  `src/styles/tokens/_palette.scss` (palette tier), `_scales.scss` (space, type, border, shadow,
  radius, z-index, motion, sizes) and `src/styles/tokens/themes/_light.scss` (semantic tier). Themes sit inside
  `tokens/` because the constitution defines every design token there.
- The light theme is declared on `:root, [data-theme='light']`. The page works without the
  attribute, and a later theme only needs its own `[data-theme='…']` block.
- `index.html` sets `<html data-theme="light">`. The Storybook preview sets the same attribute.
- Palette values are hex (sRGB). This makes the contrast calculation on the Colors page exact
  and easy to verify.
- Reduced motion lives in the tokens: under `@media (prefers-reduced-motion: reduce)` all
  `--duration-*` tokens are `0ms`. This needs no `!important` (constitution forbids it), unlike
  the current template `index.css`.
- SCSS variables exist only for build-time values: the breakpoint map and mixin parameters.

**Rationale**: This is the constitution's two-tier model. Themes override semantic tokens only
(FR-005), and one edit to a semantic token propagates everywhere (SC-005).

Full token tables: [data-model.md](./data-model.md).

---

## R-05 Converting the Base UI baseline CSS

**Decision**: The verbatim CSS Modules demos are stored in
[`research/base-ui-baseline/`](./research/base-ui-baseline/README.md) (fetched from
`https://base-ui.com/react/components/<name>.md`, Base UI 1.9.0, MIT). Each component's
`.module.scss` starts as a copy of its baseline file and is converted using these rules:

1. Keep selectors, `data-*` state selectors and nesting.
2. Remove every `prefers-color-scheme: dark` block (themes use `[data-theme]`).
3. Replace raw values with tokens: `oklch(14.5% 0 0deg)` → `var(--color-text)` /
   `var(--color-border)`, `white` → `var(--color-surface)`, `0.875rem` → `var(--font-size-sm)`,
   `150ms ease` → `var(--duration-fast) var(--easing-standard)`, `2rem` height →
   `var(--control-height-sm)`.
4. Replace border, shadow, hover/active and focus declarations with `brutal-surface`,
   `brutal-interactive` and `focus-ring`.
5. Keep `@media (any-pointer: coarse)` → `var(--font-size-md)` (1rem) input font, which prevents
   iOS zoom on focus, and `@media (hover: hover)` around hover rules.
6. Convert every baseline `px` (`1px` borders, `2px` outlines, `-1px` offsets) to the rem tokens
   `--border-width`, `--focus-width` and `--focus-offset`. No `px` survives the conversion
   (constitution 1.3.0, Units).

Link, Card and Logo have no Base UI demo and are written from semantic HTML under the same rules.

**Rationale**: This is the developer's instruction. Base UI's baseline already handles the details
correctly (no hover on touch devices, coarse-pointer input sizing, `data-disabled` guards on
`:hover`/`:active`).

---

## R-06 Neo-Brutalist visual system

**Decision**:

- **Units**: all lengths are rem (constitution 1.3.0). The pixel equivalents in the
  comments below assume the default 16px root and only explain the visual weight.
- **Border**: one width, `--border-width: 0.125rem` (≈ 2px), solid, `--color-border` (plum ink).
- **Hard shadow**: `X Y 0 0 var(--color-shadow)`, never blurred. One offset pattern at two sizes:
  `--shadow-offset: 0.25rem` (≈ 4px) for buttons, cards and inputs, and
  `--shadow-offset-sm: 0.125rem` for compact controls (checkbox box, switch track).
- **Interaction pattern** (`brutal-interactive`):
  - rest: shadow at offset N;
  - hover (`hover: hover` only): half-press, translate by `N / 2` on both axes, shadow `N / 2`
    (changed at Checkpoint B on 2026-12-19; the first build lifted the element by a
    `--shadow-lift` token and grew the shadow, which read as too big);
  - a transparent hit area over the resting box plus its shadow stays put while the element
    moves, so the cursor, hover and press hold across the whole area;
  - focus-visible: the shadow drops to 0, so it does not collide with the focus ring;
  - active: `translate(N, N)`, shadow 0. The element is pressed into its shadow;
  - disabled: no transform, no shadow, `--color-disabled-*` colors, `cursor: not-allowed`.
- **Radius**: `--radius-none: 0` and `--radius-sm: 0.25rem`. Controls and cards use
  `--radius-sm`, and the switch thumb and checkbox box use `--radius-none`. This is reviewed in
  Storybook.
- **Focus ring** (`focus-ring`): `outline: var(--focus-width) solid var(--color-focus)` with
  `outline-offset: var(--focus-offset)` (0.1875rem and 0.125rem), on `:focus-visible` only. Text
  fields use a thinner `--border-width` ring (Checkpoint B). The gap
  of page color between ring and border keeps the ring distinct from the ink border. Links also get a highlight background
  (`--color-focus-bg`, yellow). This is the GOV.UK pattern and reads well on brutalist surfaces.
- **Forced colors**: borders and outlines survive in forced-colors mode, but hard shadows and
  background fills do not. The switch thumb gets a border so it stays visible, and the checkbox
  indicator uses `currentColor`.

**Rationale**: Follows the constitution's visual rules: one border width, one shadow pattern, and
distinct hover/active/focus/disabled states.

---

## R-07 Color palette from the brand colors

**Decision**: Six families, each anchored on or derived from the brand. All values and the
light-theme mapping are in [data-model.md](./data-model.md#palette-tokens).

- **red** (crimson): `red-600 = #C31432`, the brand color unchanged, which already passes 6.06:1
  with white text. Lighter and darker steps keep the same hue.
- **ink** (plum): `ink-900 = #240B36`, the brand color unchanged. It is used for text, borders,
  shadows and focus.
- **paper** (warm neutral): `paper-50 #FFF8F0` page background, `paper-0 #FFFFFF` raised surfaces,
  `paper-100/200/300` for sunken and disabled surfaces.
- **yellow** (the one highlight, **Approved** as "brand + 1 highlight"): hover fills, highlights,
  focus background, badges.
- **green / orange / blue**: success, warning, info. Each has a surface tint, a border step and a
  text step.

**Danger vs primary** (**Approved**: outlined danger): primary is filled crimson. Danger is a paper
surface with `red-700` text and border, plus a warning icon. It is distinct from primary by fill,
icon and verb, not by color alone.

**Contrast verification** (WCAG 2.x relative luminance, computed 2026-12-17):

| Pair | Ratio | Need | Result |
|---|---|---|---|
| text ink-900 / page paper-50 | 16.95 | 4.5 | pass |
| text ink-900 / surface paper-0 | 17.85 | 4.5 | pass |
| muted ink-600 / paper-50 | 10.11 | 4.5 | pass |
| placeholder ink-500 / paper-0 | 6.98 | 4.5 | pass |
| disabled ink-400 / paper-100 | 3.68 | (exempt) 3.0 target | pass |
| on-primary paper-0 / red-600 | 6.06 | 4.5 | pass |
| on-primary paper-0 / red-700 (hover) | 8.22 | 4.5 | pass |
| primary red-600 / paper-50 (boundary) | 5.75 | 3.0 | pass |
| link red-700 / paper-50 | 7.81 | 4.5 | pass |
| danger text red-700 / paper-50 | 7.81 | 4.5 | pass |
| danger text red-800 / red-50 | 10.06 | 4.5 | pass |
| border and focus ink-900 / paper-50 | 16.95 | 3.0 | pass |
| ink-900 / yellow-300 (highlight, secondary hover) | 13.32 | 4.5 | pass |
| success green-800 / green-100 | 8.91 | 4.5 | pass |
| warning orange-800 / orange-100 | 8.56 | 4.5 | pass |
| info blue-800 / blue-100 | 9.49 | 4.5 | pass |
| switch on-track red-600 / paper-0 | 6.06 | 3.0 | pass |
| link red-700 vs body ink-900 | 2.17 | 3.0 | **fail**: links are therefore always underlined (FR-021) |

**Alternatives considered**: Strict two-hue palette, or a full accent set. The developer chose
brand + 1 highlight.

---

## R-08 Typography

**Decision**:

- `--font-family-sans: 'Space Grotesk', system-ui, sans-serif` and
  `--font-family-mono: 'Space Mono', ui-monospace, monospace`.
- Weights: `--font-weight-regular: 400`, `--font-weight-medium: 500`, `--font-weight-bold: 700`,
  all inside the variable font's 300–700 axis (FR-007). Space Mono has 400 and 700 only, so mono
  text uses regular or bold.
- Sizes (rem, relative to the user's root font size): xs 0.75, sm 0.875, md 1, lg 1.125, xl 1.375, 2xl 1.75, 3xl 2.25.
- Line heights: `--line-height-tight: 1.1` (display), `--line-height-snug: 1.3` (headings),
  `--line-height-normal: 1.5` (body).
- Headings use bold with `--letter-spacing-tight: -0.01em`. Buttons and labels use medium/bold.
  Body text uses regular.

**Rationale**: A small, deliberate scale (constitution). Space Grotesk at bold is the main source
of the brutalist voice.

---

## R-09 Font delivery

**Decision**:

- `git mv` the font files from `specs/001-design-system-foundation/assets/fonts/` to
  `src/frontend/src/assets/fonts/{space-grotesk,space-mono}/`, keeping each `OFL.txt` next to its
  fonts.
- `@font-face` rules live in `src/styles/_fonts.scss`. They use `font-display: swap`, a weight
  range `300 700` for the variable file, and one rule per Space Mono style. Vite fingerprints the
  URLs.
- Ship the TTF files unchanged for now. Both OFL files declare no Reserved Font Name, so a later
  WOFF2 conversion (about 50% smaller) is allowed if performance asks for it.

**Rationale**: Self-hosted fonts (FR-007), unchanged binaries with provenance, and one copy in the
repository.

---

## R-10 Logo, favicon and workshop branding

**Decision**:

- `components/ui/Logo/Logo.tsx`: the bird paths inline with `fill="currentColor"`. With a `title`
  prop it renders `role="img"` and `<title>`, and without one it renders `aria-hidden="true"`
  (FR-017). Size comes from CSS (`--logo-size-*`), and the aspect ratio comes from the original
  viewBox `0 0 364 319`.
- `public/favicon.svg`: the same paths filled with ink `#240B36`, plus an embedded
  `@media (prefers-color-scheme: dark)` rule that switches the fill to paper, so the mark stays
  visible on dark browser chrome (FR-018). `index.html` links it, and the Aspire template icons
  are removed.
- `public/brand-mark.svg`: the same paths filled with ink `#240B36` and no media query. Storybook
  uses it as `brandImage`, because its sidebar is always light while `favicon.svg` follows the OS
  color scheme and would turn paper-on-paper in dark mode.
- Storybook manager theme (`.storybook/manager.ts`, `storybook/theming` `create`): `base: 'light'`,
  `brandTitle: 'Drozdimate'`, `brandImage: '/brand-mark.svg'`, `colorPrimary`/`colorSecondary` from the
  palette, `fontBase` Space Grotesk (FR-015). The manager cannot read CSS tokens, so these few hex
  values are duplicated there with a comment pointing to `_palette.scss`.
- The original `bird.svg` moves to `src/frontend/src/assets/brand/bird.svg` as the source of truth,
  and the spec's Provided Assets table is updated to the new paths.

---

## R-11 Component workshop (Storybook)

**Decision**:

- Storybook 11 with `@storybook/react-vite`, addons `addon-docs`, `addon-a11y`, `addon-vitest`.
- `.storybook/preview.ts` imports `src/styles/index.scss` (the same global entry as `main.tsx`)
  and sets `data-theme="light"` on the preview `<html>` through a decorator (FR-012). It also sets
  `parameters.a11y.test = 'error'`, so a violation fails the story test (FR-016).
- Stories live next to components (`Button.stories.tsx`). Foundation pages are MDX in
  `src/storybook/foundations/`.
- npm scripts: `storybook` (dev on port 6006) and `build-storybook`.

**Rationale**: The constitution mandates Storybook (React + Vite) with the a11y addon. Loading the
same global entry guarantees that stories match the app.

---

## R-12 Foundation pages read live tokens

**Decision**:

- `src/storybook/foundations/tokens.ts` walks `document.styleSheets` and collects custom properties
  declared on `:root` / `[data-theme='light']`, grouped by prefix (`--palette-`, `--color-`,
  `--space-`, `--font-`, …). It resolves each value with `getComputedStyle`.
- `contrast.ts` holds the pure WCAG relative-luminance and ratio functions, covered by unit tests.
- Doc blocks (`ColorPalette`, `SemanticColors`, `TypeScale`, `SpacingScale`, `BorderShadow`,
  `RadiusScale`, `MotionScale`, `LogoUsage`) render those values. Each MDX page is mostly one
  block plus usage prose.
- Pages: Introduction, Colors, Typography, Spacing, Borders & Shadows, Radii, Motion, Logo
  (FR-013).

**Rationale**: FR-014: pages cannot drift because they hold no values. A token renamed or removed
in SCSS disappears from the page on reload.

**Alternatives considered**: A hand-written JSON token manifest. It duplicates values and can
drift. Style Dictionary as the source of truth would add a build step and a dependency for one
theme.

---

## R-13 Testing

**Decision**: One `vitest.config.ts` with two projects:

- `unit`: jsdom with React Testing Library, user-event and jest-dom. It covers component
  interaction tests (`*.test.tsx` next to each component, FR-027) and `contrast.ts` and
  `tokens.ts` logic. Queries use role and label.
- `storybook`: `@storybook/addon-vitest` plugin, browser mode with `@vitest/browser-playwright`
  and headless Chromium. Every story renders and its axe checks must pass (FR-016, SC-003).

npm scripts: `test` (both projects), `test:unit`, `test:storybook`. `npx playwright install
chromium` runs once (**Approved**).

**Rationale**: The constitution names Vitest + RTL for interaction tests. Browser-mode story tests
catch real-CSS issues (contrast, focus visibility) that jsdom cannot see.

---

## R-14 Lint and style guards

**Decision**:

- **ESLint**: add `eslint-plugin-jsx-a11y-x` (recommended config) and `eslint-plugin-storybook`
  (flat recommended). `eslint-plugin-jsx-a11y` 6.10.2 declares `eslint ^3 … ^9` only. The
  `eslint-community` fork `jsx-a11y-x` 0.2.1 declares `^9 || ^10` and has the same rules
  (**Approved**).
- **Stylelint** with `stylelint-config-standard-scss` for all `.scss`, plus
  `unit-disallowed-list: [px]` on every `.scss` file, including tokens, themes, mixins and
  breakpoints (constitution 1.3.0, Units). A stricter override applies to
  `src/components/**/*.module.scss` (SC-002, FR-029, **Approved**):
  - `color-no-hex: true`, `color-named: 'never'`;
  - `function-disallowed-list: [rgb, rgba, hsl, hsla, hwb, lab, lch, oklab, oklch, color]`;
  - `unit-disallowed-list: [px, rem, em, ms, s]` (values come from tokens; `0` and `%` are allowed);
  - `declaration-property-value-allowed-list` for `font-family` and `box-shadow`: only `var(…)`,
    `inherit` or `none`;
  - `selector-max-compound-selectors`/`max-nesting-depth: 3` (constitution nesting limit);
  - `declaration-no-important: true`.
- npm scripts: `lint` runs ESLint and Stylelint (`lint:js`, `lint:css`).

---

## R-15 Icons

**Decision**: `lucide-react` (**Approved**). Icons are imported per icon for tree-shaking. A global
rule in `_base.scss` sets `svg.lucide { stroke-width: var(--icon-stroke); }` with
`--icon-stroke: 2.5`, giving a bolder line that matches the brutalist border. Sizes come from
`--icon-size-sm|md|lg`. Icons inside controls are `aria-hidden`, and their meaning is carried by
text or by an accessible label.

Icons used in this feature: `Check` and `Minus` (checkbox), `CircleAlert` (field error, danger
button), `ArrowUpRight` (external link), `LoaderCircle` (button loading), plus sample icons in
IconButton stories.

---

## R-16 Component API shape

**Decision**: The full prop contracts are in [contracts/components.md](./contracts/components.md).
Key choices:

- Button `variant: 'primary' | 'secondary' | 'ghost' | 'danger'`, `size: 'sm' | 'md' | 'lg'`, and
  three booleans at most (`loading`, `fullWidth`, native `disabled`), within the constitution's
  smell threshold.
- Loading follows Base UI guidance: `disabled` + `focusableWhenDisabled` + `aria-labelledby`
  on the label span, `aria-busy="true"`, and a spinner icon. Under reduced motion the spinner is
  static. The label stays as the caller wrote it; the static `LoaderCircle` icon, `aria-busy` and
  the disabled styling carry the loading state.
- Field is a compound API (`Field.Root`, `.Label`, `.Control`, `.Description`, `.Error`), plus a
  `TextField` convenience that composes them for the common case. That convenience is what the
  later `useAppForm` binding will wrap.
- Required fields: the control gets the native `required` attribute (announced by screen readers),
  and the label shows an `aria-hidden` asterisk. Optional fields are not marked.
- Card is a compound (`Card.Root`, `.Header`, `.Title`, `.Body`, `.Footer`, `.Link`).
  `Card.Root interactive` + `Card.Link` uses the stretched-link pattern: one real link whose
  `::after` covers the card, so the whole card is clickable without nesting interactive elements.

---

## R-17 Responsive and sizing

**Decision**:

- Breakpoints in an SCSS map, defined once in `src/styles/_breakpoints.scss`: `sm 40rem`,
  `md 48rem`, `lg 64rem`, `xl 80rem`. The mixin `up($name)` emits `@media (width >= …)`.
- Control heights: `--control-height-sm: 2rem`, `md: 2.5rem`, `lg: 3rem`. At the default
  font size all exceed the WCAG 2.2 AA 24×24 CSS-pixel target, and they grow with the user's font
  size. Checkbox box 1.5rem, so the box alone meets the 24×24 target
  without relying on the label (the label still toggles it). Switch track 2.75 × 1.5rem.
- No fixed widths in components. Field fills its container, and stories cap the width with a
  decorator, not in the component.

---

## R-18 Template cleanup

**Decision**: Remove the Aspire starter leftovers: `src/App.css`, `public/Aspire.png`,
`public/github.svg`, and the old `index.css` (replaced by `src/styles/index.scss`). `App.tsx`
becomes a minimal placeholder showing the Logo and a Button, which proves the app loads tokens and
fonts. `index.html` gets title `Drozdimate`, the favicon and `data-theme="light"`.
