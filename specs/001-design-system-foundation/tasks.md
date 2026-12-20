---

description: "Task list for the Design System Foundation feature"
---

# Tasks: Design System Foundation

**Input**: Design documents from `specs/001-design-system-foundation/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/components.md](./contracts/components.md),
[contracts/styles.md](./contracts/styles.md), [quickstart.md](./quickstart.md)

**Tests**: Included. The spec requires them: FR-016 (accessibility checks on every story), FR-027
(interaction tests for every interactive component), and constitution IV ("interactive components
are tested with Vitest"). Test tasks come before the implementation they cover. Each should fail
first, then pass after implementation.

**Organization**: Tasks are grouped by user story. The stories are layered, not independent:
US2 renders the tokens from US1, and US3 styles components with US1's tokens and reviews them in
US2's workshop (spec: "They depend on stories 1 and 2").

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to (US1, US2, US3)

## Path Conventions

Frontend-only change. Source paths are under `src/frontend/`, feature documents under
`specs/001-design-system-foundation/`. All paths are written in full from the repository root.
Run npm commands from `src/frontend`.

Rules that apply to every task (not repeated per task):

- No `px` in any `.scss` or token (`data-model.md` V-6, constitution 1.3.0 Units).
- Component styles use `--color-*` and scale tokens only, never `--palette-*` and never raw values
  (`data-model.md` V-1, FR-029).
- No `any`, no `!important`, nesting ≤ 3, no inline `style` for visual styling except values
  computed at runtime (constitution, SCSS), such as a foundation block setting
  ``style={{ backgroundColor: `var(${name})` }}`` for a token name it discovered from the style sheets.
- Comments and docs in English, written per the `/stop-slop` skill (constitution VIII).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dependencies, tool configuration, asset moves and template cleanup (plan step 1)

- [X] T001 Install the packages from research R-01 in `src/frontend/package.json`: dependencies `@base-ui/react@^1.9.0`, `lucide-react@^1.94.0`; devDependencies `sass-embedded@^1.109.0` (planned ^2.1.0; Vite 8 peers only 1.x, developer chose 1.x on 2026-12-19, R-01), `storybook@^11.0.7`, `@storybook/react-vite@^11.0.7`, `@storybook/addon-docs@^11.0.7`, `@storybook/addon-a11y@^11.0.7`, `@storybook/addon-vitest@^11.0.7`, `vitest@^5.1.2`, `@vitest/browser-playwright@^5.1.2`, `playwright@^1.66.0`, `jsdom@^31.3.0`, `@testing-library/react@^16.3.3`, `@testing-library/user-event@^14.6.15`, `@testing-library/jest-dom@^8.0.0`, `eslint-plugin-jsx-a11y-x@^0.2.1`, `eslint-plugin-storybook@^11.0.7`, `stylelint@^18.2.0`, `stylelint-config-standard-scss@^18.0.0`. Run `npm install` without `--legacy-peer-deps`; stop and report if a peer conflict appears
- [X] T002 Download the Playwright browser once with `npx playwright install chromium` from `src/frontend` (approved in R-13)
- [X] T003 Configure `src/frontend/vite.config.ts`: add `css.preprocessorOptions.scss.loadPaths: ['src/styles']` and `resolve.alias` `@` → `src` (R-03); keep the existing `/api` proxy unchanged
- [X] T004 [P] Add `"baseUrl": "."` and `"paths": { "@/*": ["src/*"] }` to `src/frontend/tsconfig.app.json`; add `vitest.config.ts` and `.storybook/**/*.ts` to the `include` of `src/frontend/tsconfig.node.json` (or a new referenced `tsconfig.storybook.json`) so `tsc -b` type-checks them
- [X] T005 [P] Create `src/frontend/stylelint.config.mjs` per research R-14: extend `stylelint-config-standard-scss`; `unit-disallowed-list: ['px']` and `declaration-no-important: true` for every `.scss`; `max-nesting-depth: 3`; `selector-max-compound-selectors: 3`; `selector-class-pattern` that allows PascalCase Base UI part names (`.Root`, `.Thumb`) and camelCase modifiers; an override for `src/components/**/*.module.scss` with `color-no-hex`, `color-named: 'never'`, `function-disallowed-list: [rgb, rgba, hsl, hsla, hwb, lab, lch, oklab, oklch, color]`, `unit-disallowed-list: [px, rem, em, ms, s]`, `declaration-property-value-allowed-list` for `font-family` (only `var(…)`/`inherit`) and `box-shadow` (only `var(…)`, `inherit` or `none`, exactly as approved in R-14; components compose shadows through the `brutal-shadow` mixin instead), and `declaration-property-value-disallowed-list` with `/var\(--palette-/` for all properties (contracts/styles.md "Token availability")
- [X] T006 [P] Extend `src/frontend/eslint.config.js`: add `eslint-plugin-jsx-a11y-x` recommended config for `**/*.tsx` and `eslint-plugin-storybook` flat recommended for `*.stories.tsx`/`*.mdx`; make `@typescript-eslint/no-explicit-any` an explicit `error`; add `storybook-static` to `globalIgnores` (R-14)
- [X] T007 [P] Create `src/frontend/src/test/setup.ts`: import `@testing-library/jest-dom/vitest` and call RTL `cleanup()` in `afterEach` (R-13)
- [X] T008 Create the Storybook scaffold (R-11): `src/frontend/.storybook/main.ts` (framework `@storybook/react-vite`, addons `@storybook/addon-docs`, `@storybook/addon-a11y`, `@storybook/addon-vitest`, stories `../src/**/*.mdx` and `../src/**/*.stories.@(ts|tsx)`, `staticDirs: ['../public']`); a minimal `src/frontend/.storybook/preview.ts` with only `parameters: { layout: 'padded', a11y: { test: 'error' } }` (styles and decorator are added in T038); `src/frontend/.storybook/vitest.setup.ts` calling `setProjectAnnotations` with the a11y addon annotations and the preview. **Done without `vitest.setup.ts`** (2026-12-19): Storybook 11's Vitest plugin applies the preview and addon annotations through its own setup file and throws `ProjectAnnotationsAlreadyAppliedError` when a user file calls `setProjectAnnotations` before it
- [X] T009 Create `src/frontend/vitest.config.ts` with two projects (R-13): `unit` (environment `jsdom`, `setupFiles: ['src/test/setup.ts']`, include `src/**/*.test.{ts,tsx}`, same `@` alias and SCSS `loadPaths` as Vite, CSS Modules enabled) and `storybook` (`storybookTest({ configDir: '.storybook' })` plugin, browser mode via `@vitest/browser-playwright` with headless Chromium, no extra `setupFiles`, see T008)
- [X] T010 Add npm scripts to `src/frontend/package.json`: `lint` (`npm run lint:js && npm run lint:css`), `lint:js` (`eslint .`), `lint:css` (`stylelint "src/**/*.scss" --allow-empty-input`, so the check passes before the first SCSS file exists), `test` (`vitest run`), `test:unit` (`vitest run --project unit`), `test:storybook` (`vitest run --project storybook`), `storybook` (`storybook dev -p 6006`), `build-storybook` (`storybook build`); add `storybook-static` to `src/frontend/.gitignore`
- [X] T011 [P] Move the provided assets with `git mv` (not copy; R-09, R-10): `specs/001-design-system-foundation/assets/fonts/space-grotesk/*` → `src/frontend/src/assets/fonts/space-grotesk/`, `specs/001-design-system-foundation/assets/fonts/space-mono/*` → `src/frontend/src/assets/fonts/space-mono/` (each `OFL.txt` stays next to its fonts), and `specs/001-design-system-foundation/assets/bird.svg` → `src/frontend/src/assets/brand/bird.svg`; leave the file contents unchanged
- [X] T012 Update the "Provided Assets" table in `specs/001-design-system-foundation/spec.md` to the new paths from T011, change its intro line ("All paths are relative to this feature folder") to say the paths are relative to the repository root, and note the move date (R-10). FR-007, FR-017 and the Logo assumption already point to the table and need no change
- [X] T013 Remove the Aspire template leftovers (R-18): delete `src/frontend/src/App.css`, `src/frontend/src/index.css`, `src/frontend/public/Aspire.png` and `src/frontend/public/github.svg`; reduce `src/frontend/src/App.tsx` to `<main><h1>Drozdimate</h1></main>`; remove the `./index.css` import from `src/frontend/src/main.tsx`; remove the Aspire.png favicon link from `src/frontend/index.html` (the new favicon comes in T039)

**Checkpoint**: Dependencies installed, configs in place, template gone.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The review log and a green toolchain before any styling starts

**⚠️ CRITICAL**: No user story work begins until this phase is complete

- [X] T014 Create `specs/001-design-system-foundation/review.md`: a "Foundations" section for Checkpoint A, and a component table with columns Component, Baseline, Status, Date, Notes and one row each for Button, IconButton, ButtonLink, Link, Field/TextField/Input, Checkbox, Switch, Card and Logo. Fill Baseline per `data-model.md` Component.baseline (the matching file in `research/base-ui-baseline/` or "semantic HTML"). Every Status starts `pending` and follows the transitions in `data-model.md` Component.review status. State the rule that no feature page may import a component that is not `approved`. Rows follow `data-model.md` Component.name
- [X] T015 Verify the empty toolchain from `src/frontend`: `npm run lint`, `npm run build` and `npx vitest run --project unit --passWithNoTests` exit 0. Fix configuration errors from T003–T010 before continuing

**Checkpoint**: Foundation ready. User story work can begin.

---

## Phase 3: User Story 1 - Brand palette, tokens and light theme (Priority: P1) 🎯 MVP

**Goal**: One documented set of design values (palette, semantic roles, scales), one light theme,
the brand fonts, the global baseline and the Neo-Brutalist mixins.

**Independent Test**: The app (`npm run dev`) renders on the warm paper background with ink text
in Space Grotesk using semantic roles only. Changing one semantic token in
`src/frontend/src/styles/tokens/themes/_light.scss` changes every place that uses it. `npm run test:unit`
proves every contrast pair passes WCAG 2.2 AA.

### Tests for User Story 1

- [X] T016 [P] [US1] Write `src/frontend/src/storybook/foundations/contrast.test.ts` for the pure WCAG functions in `contrast.ts`: hex parsing (`#RGB` and `#RRGGBB`, invalid input), relative luminance, contrast ratio (`#000000`/`#FFFFFF` = 21; `#240B36` on `#FFF8F0` = 16.95 rounded to two decimals) and an AA check by kind (`text` 4.5, `large-text` 3, `ui` 3). Confirm it fails before T018
- [X] T017 [P] [US1] Write `src/frontend/src/styles/tokens/themes/light.test.ts`. It imports `../_palette.scss?raw` and `./_light.scss?raw`, parses the custom-property declarations, and asserts: (a) the theme block uses the selector in `data-model.md` Theme.selector; (b) it sets every token listed in `data-model.md` Theme.sets (the full "Semantic color tokens" table); (c) it declares only `--color-*` names and never a palette or scale token (`data-model.md` V-3); (d) every row of the `data-model.md` "Contrast pairs" table, resolved through the palette, meets its threshold using `contrast.ts` (V-4); the exempt disabled pair is checked as kind `ui` (3.0). Confirm it fails before T019–T021

### Implementation for User Story 1

- [X] T018 [US1] Implement `src/frontend/src/storybook/foundations/contrast.ts`: `parseHex`, `relativeLuminance`, `contrastRatio` and `meetsAA(ratio, kind)` as pure functions with no DOM access, so T016 passes
- [X] T019 [P] [US1] Create `src/frontend/src/styles/tokens/_palette.scss`: every palette token on `:root` as hex, named `--palette-<family>-<step>` (`data-model.md` V-2), with the families from `data-model.md` Palette tokens.Family, the values from Palette tokens.Steps and the anchors from Palette tokens.Brand anchor
- [X] T020 [P] [US1] Create `src/frontend/src/styles/tokens/_scales.scss`: every scale token on `:root` from `data-model.md` Scale tokens (Space, Font family, Font size, Font weight, Line height, Letter spacing, Border, Shadow, Radius, Focus, Z-index, Motion, Control size, Icon, Logo), all lengths in rem (V-6). Scale tokens.Font weight values stay within 300–700. For Scale tokens.Motion, add a `@media (prefers-reduced-motion: reduce)` block on `:root` that sets every `--duration-*` to `0ms` (V-5), without `!important`
- [X] T021 [US1] Create `src/frontend/src/styles/tokens/themes/_light.scss` for the theme named in `data-model.md` Theme.name, with the selector from Theme.selector, declaring every name in `data-model.md` Semantic color tokens.Token with its Semantic color tokens.Value through `var(--palette-…)` references, so the set matches Theme.sets (depends on T019). T017 passes after this task
- [X] T022 [P] [US1] Create `src/frontend/src/styles/_fonts.scss` (contracts/styles.md "Global entry" item 1, R-09): one `@font-face` for `Space Grotesk` from `../assets/fonts/space-grotesk/SpaceGrotesk-VariableFont_wght.ttf` with `font-weight: 300 700`, and four for `Space Mono` (400/700 × normal/italic) from `../assets/fonts/space-mono/`; every rule uses `font-display: swap` and `format('truetype')`
- [X] T023 [P] [US1] Create `src/frontend/src/styles/_breakpoints.scss`: the `$breakpoints` map `sm 40rem`, `md 48rem`, `lg 64rem`, `xl 80rem` (`data-model.md` Scale tokens, build-time map) and the `up($breakpoint)` mixin per contracts/styles.md, emitting `@media (width >= …)` and raising `@error` for an unknown name (R-17) (`data-model.md` Mixin.Mixin `up`, Mixin.Purpose)
- [X] T024 [P] [US1] Create `src/frontend/src/styles/mixins/_brutal.scss` with `brutal-shadow($offset: md, $raised: false, $inset: null)`, `brutal-surface($offset: md, $radius: sm)` and `brutal-interactive($offset: md)` exactly as specified; `brutal-surface` and `brutal-interactive` build every shadow through `brutal-shadow` in contracts/styles.md "Mixins" and research R-06 (hover lift only inside `@media (hover: hover)` and `:not([data-disabled])`, active press into the shadow, disabled flattening with `--color-disabled-*` and `cursor: not-allowed`, transitions on `--duration-fast`/`--easing-standard`). Any `$offset` other than `sm`/`md` (`brutal-shadow` also takes `none`), `$radius` other than `none`/`sm`, or `$inset` other than `null`/`danger` is a Sass `@error` (`data-model.md` Mixin.Mixin `brutal-shadow`/`brutal-surface`/`brutal-interactive`, Mixin.Purpose)
- [X] T025 [P] [US1] Create `src/frontend/src/styles/mixins/_focus.scss` with `focus-ring($offset: var(--focus-offset))` per contracts/styles.md (`:focus-visible` outline `var(--focus-width) solid var(--color-focus)`) (`data-model.md` Mixin.Mixin `focus-ring`, Mixin.Purpose)
- [X] T026 [P] [US1] Create `src/frontend/src/styles/mixins/_a11y.scss` with `visually-hidden` per contracts/styles.md (clip-path pattern, `0.0625rem` size) (`data-model.md` Mixin.Mixin `visually-hidden`, Mixin.Purpose)
- [X] T027 [P] [US1] Create `src/frontend/src/styles/mixins/_motion.scss` with `reduced-motion` per contracts/styles.md (`data-model.md` Mixin.Mixin `reduced-motion`, Mixin.Purpose)
- [X] T028 [US1] Create `src/frontend/src/styles/_mixins.scss` that `@forward`s `mixins/brutal`, `mixins/focus`, `mixins/a11y`, `mixins/motion` and `breakpoints`, so modules write `@use 'mixins' as *;` (depends on T023–T027)
- [X] T029 [P] [US1] Create `src/frontend/src/styles/_reset.scss` (contracts/styles.md item 3): `box-sizing: border-box` on everything, margin reset, media elements `display: block; max-inline-size: 100%`, form controls inherit `font`
- [X] T030 [US1] Create `src/frontend/src/styles/_base.scss` (contracts/styles.md item 4): `body` with `--font-family-sans`, `--font-size-md`, `--line-height-normal`, `--color-text` on `--color-bg`; `::selection` with `--color-highlight`/`--color-on-highlight`; `svg.lucide { stroke-width: var(--icon-stroke); }` (R-15); default `:focus-visible` through `@include focus-ring` (depends on T028)
- [X] T031 [P] [US1] Create `src/frontend/src/styles/_typography.scss` (contracts/styles.md item 5, R-08): `h1`–`h6` mapped to `--font-size-3xl` … `--font-size-md` with `--font-weight-bold`, `--line-height-snug`/`-tight` and `--letter-spacing-tight`; `p` with body leading; `code`, `kbd`, `pre` in `--font-family-mono`, with `pre` on `--color-surface-sunken`
- [X] T032 [US1] Create `src/frontend/src/styles/index.scss`, the single global entry, using `@use` in this order: `fonts`, `tokens/palette`, `tokens/scales`, `tokens/themes/light`, `reset`, `base`, `typography` (contracts/styles.md "Global entry"; nothing else global, FR-008)
- [X] T033 [US1] Import `./styles/index.scss` once in `src/frontend/src/main.tsx`; in `src/frontend/index.html` set `<html lang="en" data-theme="light">` as required by `data-model.md` Theme.applied by, and `<title>Drozdimate</title>`
- [X] T034 [US1] Validate US1 from `src/frontend`: `npm run test:unit` (T016, T017 green), `npm run lint:css`, `npm run build`. Run `npm run dev` and confirm paper background, ink text and Space Grotesk on the placeholder heading. Temporarily point `--color-text` in `src/frontend/src/styles/tokens/themes/_light.scss` at another palette value, confirm the page follows (acceptance scenario 2), then revert

**Checkpoint**: Tokens, theme, fonts, global baseline and mixins exist. US1 is testable alone.

---

## Phase 4: User Story 2 - Component workshop with foundation pages (Priority: P2)

**Goal**: A branded Storybook that loads the same global styles as the app, with eight foundation
pages that read tokens live, plus the Logo component and favicon they need.

**Independent Test**: `npm run storybook`; every page under Foundations shows each token with its
name and live rendering; the accessibility panel shows 0 violations; `npm run test:storybook` is
green; editing `--color-primary` updates the Colors page after HMR with no page edit
(quickstart §3).

### Tests for User Story 2

- [X] T035 [P] [US2] Write `src/frontend/src/storybook/foundations/tokens.test.ts` (jsdom): inject a `<style>` with a `:root` rule, a rule with the selector list `:root, [data-theme='light']` (the form `_light.scss` emits, `data-model.md` Theme.selector) and an unrelated selector, then assert that the reader collects only those custom properties in source order, groups them by prefix (`--palette-`, `--color-`, `--space-`, `--font-`, `--line-height-`, `--letter-spacing-`, `--border-`, `--shadow-`, `--radius-`, `--focus-`, `--z-`, `--duration-`, `--easing-`, `--control-`, `--checkbox-`, `--switch-`, `--icon-`, `--logo-`), resolves `var(--x)` chains to the final value with a pure resolver, and skips style sheets whose `cssRules` throw (cross-origin)
- [X] T036 [P] [US2] Write `src/frontend/src/components/ui/Logo/Logo.test.tsx` per contracts/components.md "Logo" test obligations: with `title`, `getByRole('img', { name: title })` works; without it, the SVG has `aria-hidden="true"` and no `img` role is exposed; the `size` prop selects the matching size class (default `md`)

### Implementation for User Story 2

- [X] T037 [US2] Implement `src/frontend/src/storybook/foundations/tokens.ts` (R-12): `readTokens()` walks `document.styleSheets` (recursing into `@media` rules is not needed; only top-level rules count, and a rule counts when any selector in its comma-separated `selectorText` is `:root` or `[data-theme='light']`) and returns grouped `{ name, rawValue, resolvedValue }` entries; `resolveToken(name, map)` follows `var()` references. No token values in source (`data-model.md` Foundation page rule). T035 passes
- [X] T038 [US2] Complete `src/frontend/.storybook/preview.ts` per contracts/styles.md "Storybook preview contract": import `../src/styles/index.scss`; add a global decorator that sets `document.documentElement.dataset.theme = 'light'` (`data-model.md` Theme.applied by) and wraps each story in a padded container on `--color-bg`; keep `layout: 'padded'` and `a11y.test: 'error'` (FR-012, FR-016)
- [X] T039 [P] [US2] Create `src/frontend/public/favicon.svg` from the paths in `src/frontend/src/assets/brand/bird.svg` with ink fill `#240B36` and an embedded `<style>` whose `@media (prefers-color-scheme: dark)` switches the fill to paper `#FFF8F0`; link it in `src/frontend/index.html` with `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />` (FR-018, R-10). Also create `src/frontend/public/brand-mark.svg` with the same paths in ink `#240B36` and no media query, for the always-light Storybook sidebar (R-10)
- [X] T040 [US2] Create `src/frontend/.storybook/manager.ts` (R-10, FR-015): `addons.setConfig({ theme })` with `create()` from `storybook/theming`: `base: 'light'`, `brandTitle: 'Drozdimate'`, `brandImage: '/brand-mark.svg'`, `colorPrimary` red-600 `#C31432`, `colorSecondary` ink-900 `#240B36`, `appBg` paper-50 `#FFF8F0`, `textColor` ink-900, `fontBase: "'Space Grotesk', system-ui, sans-serif"`. Add one comment saying these hex values mirror `src/styles/tokens/_palette.scss` because the manager cannot read CSS tokens (depends on T039)
- [X] T041 [P] [US2] Create `src/frontend/src/components/ui/Logo/Logo.module.scss` (file layout per `data-model.md` Component.folder; baseline per Component.baseline: semantic HTML): `.Root` with `fill: currentColor`, `inline-size: auto`, `aspect-ratio: 364 / 319`, and size classes `.sm`/`.md`/`.lg` setting `block-size` from `--logo-size-*` (`data-model.md` Scale tokens.Logo)
- [X] T042 [US2] Create `src/frontend/src/components/ui/types.ts` exporting the shared `Size` and `ButtonVariant` types (contracts/components.md "Shared types"; `data-model.md` Component.folder). Then create `src/frontend/src/components/ui/Logo/Logo.tsx` (its `size` prop typed with `Size` from `@/components/ui/types`) and `src/frontend/src/components/ui/Logo/index.ts` per contracts/components.md "Logo": inline the five paths from `src/frontend/src/assets/brand/bird.svg` with `fill="currentColor"` (keep `fill-rule`/`clip-rule="evenodd"` on the first path), `viewBox="0 0 364 319"`; with `title`, render `role="img"`, a `<title>` with a `useId()` id and `aria-labelledby`; without it, `aria-hidden="true"` and `focusable="false"`. T036 passes (`data-model.md` Component.name, Component.variants / states)
- [X] T043 [US2] Create `src/frontend/src/components/ui/Logo/Logo.stories.tsx` with `tags: ['autodocs']` and the stories from contracts/components.md "Story coverage": Sizes, OnSurfaces (on `--color-bg`, on `--color-primary` with `--color-on-primary`, on `--color-text` with `--color-text-inverse`), DecorativeVsLabelled
- [X] T044 [P] [US2] Create `src/frontend/src/storybook/foundations/blocks/ColorPalette.tsx` and `ColorPalette.module.scss`: reads `--palette-*` via `readTokens()`, groups by family, and renders each step as a bordered swatch with token name and resolved hex (`data-model.md` Foundation page.Block, Foundation page.Source tokens)
- [X] T045 [P] [US2] Create `src/frontend/src/storybook/foundations/blocks/SemanticColors.tsx` and `SemanticColors.module.scss`: every `--color-*` role with its palette reference and resolved value, plus a contrast table for the pairs of `data-model.md` "Contrast pairs" (token names only in source) with live ratio from `contrast.ts`, threshold, and a pass/fail cell that uses text and an icon, not color alone (SC-001)
- [X] T046 [P] [US2] Create `src/frontend/src/storybook/foundations/blocks/TypeScale.tsx` and `TypeScale.module.scss`: one row per `--font-size-*` with name and value, rendered in `--font-family-sans` with the sample "Příliš žluťoučký kůň úpěl ďábelské ódy" plus "ěščřžýáíéůú"; weight samples for each `--font-weight-*`; line-height and letter-spacing rows; a Space Mono sample in regular, bold and italic
- [X] T047 [P] [US2] Create `src/frontend/src/storybook/foundations/blocks/SpacingScale.tsx` and `SpacingScale.module.scss`: one bar per `--space-*` with name and value
- [X] T048 [P] [US2] Create `src/frontend/src/storybook/foundations/blocks/BorderShadow.tsx` and `BorderShadow.module.scss`: shows `--border-width`, `--shadow-*` and `--focus-*` values and four demo tiles (rest, hover, pressed, focus) built with `brutal-surface`, `brutal-interactive` and `focus-ring`; the hover and pressed tiles are static renderings of those states, labelled in text
- [X] T049 [P] [US2] Create `src/frontend/src/storybook/foundations/blocks/RadiusScale.tsx` and `RadiusScale.module.scss`: one bordered square per `--radius-*`
- [X] T050 [P] [US2] Create `src/frontend/src/storybook/foundations/blocks/MotionScale.tsx` and `MotionScale.module.scss`: each `--duration-*` and `--easing-*` with its value and a demo that moves on hover/focus; a note that every duration resolves to `0ms` under reduced motion (`data-model.md` V-5)
- [X] T051 [P] [US2] Create `src/frontend/src/storybook/foundations/blocks/LogoUsage.tsx` and `LogoUsage.module.scss` using the Logo from T042: logo on `--color-bg`, on `--color-primary`, on `--color-text`; sizes from `--logo-size-*`; minimum size (`--logo-size-sm`); clear space drawn as one quarter of the logo height
- [X] T052 [P] [US2] Create `src/frontend/src/storybook/foundations/Foundations.stories.tsx` (title `Foundations/Blocks`, `tags: ['!autodocs']`) with one story per block from T044–T051: ColorPalette, SemanticColors, TypeScale, SpacingScale, BorderShadow, RadiusScale, MotionScale, LogoUsage. MDX docs pages are not run by the `storybook` Vitest project, so these stories are what puts the foundation blocks under the axe check with `a11y.test: 'error'` (FR-016, SC-001)
- [X] T053 [P] [US2] Write `src/frontend/src/storybook/foundations/Introduction.mdx` (title `Foundations/Introduction`): Neo-Brutalist principles, the two token tiers and when to use each, the "no raw values, no `px`" rule, and the module usage example from contracts/styles.md "Module usage" (`data-model.md` Foundation page.Page)
- [X] T054 [P] [US2] Write `src/frontend/src/storybook/foundations/Colors.mdx` (`Foundations/Colors`) with `ColorPalette` and `SemanticColors` and a note that links are always underlined because link vs body text is 2.17:1 (`data-model.md` Foundation page.Page)
- [X] T055 [P] [US2] Write `src/frontend/src/storybook/foundations/Typography.mdx` (`Foundations/Typography`) with `TypeScale` (`data-model.md` Foundation page.Page)
- [X] T056 [P] [US2] Write `src/frontend/src/storybook/foundations/Spacing.mdx` (`Foundations/Spacing`) with `SpacingScale` (`data-model.md` Foundation page.Page)
- [X] T057 [P] [US2] Write `src/frontend/src/storybook/foundations/BordersShadows.mdx` (`Foundations/Borders & Shadows`) with `BorderShadow` and the interaction pattern from research R-06 (`data-model.md` Foundation page.Page)
- [X] T058 [P] [US2] Write `src/frontend/src/storybook/foundations/Radii.mdx` (`Foundations/Radii`) with `RadiusScale` (`data-model.md` Foundation page.Page)
- [X] T059 [P] [US2] Write `src/frontend/src/storybook/foundations/Motion.mdx` (`Foundations/Motion`) with `MotionScale` (`data-model.md` Foundation page.Page)
- [X] T060 [P] [US2] Write `src/frontend/src/storybook/foundations/Logo.mdx` (`Foundations/Logo`) with `LogoUsage` and usage rules (inherits `currentColor`, `title` when meaningful, decorative otherwise) (`data-model.md` Foundation page.Page)
- [X] T061 [US2] Validate US2 per quickstart §3: `npm run storybook`, open every Foundations page and the Logo stories, confirm the workshop chrome shows the bird and "Drozdimate", the a11y panel shows 0 violations, and the live-token check (change `--color-primary` in `src/frontend/src/styles/tokens/themes/_light.scss`, see the Colors page update, revert) works; `npm run test:storybook` (including the `Foundations/Blocks` stories from T052) and `npm run lint` are green
- [X] T062 [US2] **Checkpoint A**: ask the developer with `AskUserQuestion` to review the palette, typography and brutal surface on the Foundations pages (plan step 3). Apply requested changes in `src/frontend/src/styles/tokens/_palette.scss`, `src/frontend/src/styles/tokens/_scales.scss` or `src/frontend/src/styles/tokens/themes/_light.scss`, keep T017 green, then update the hex values in `data-model.md`, `src/frontend/.storybook/manager.ts`, `src/frontend/public/favicon.svg` and `src/frontend/public/brand-mark.svg` if they changed. Record the outcome and date in the "Foundations" section of `specs/001-design-system-foundation/review.md`. Do not start Phase 5 until the developer approves

**Checkpoint**: The workshop is branded and documents every token from live values; the visual
direction is approved.

---

## Phase 5: User Story 3 - First primitive components (Priority: P3)

**Goal**: Button, IconButton, ButtonLink, Link, Field/TextField/Input, Checkbox, Switch and Card,
each built on its Base UI part (or semantic HTML), styled with tokens and mixins, with stories,
interaction tests and a recorded developer approval.

**Independent Test**: Open each component's stories; operate each with mouse and keyboard alone;
`npm run test` is green (RTL interaction tests and story a11y tests); every row in
`specs/001-design-system-foundation/review.md` is `approved` (quickstart §4, §6).

Rules for every component in this phase: file set and layout per `data-model.md` Component.folder;
variants and states per `data-model.md` Component.variants / states (detailed in
contracts/components.md); a Base UI-backed `.module.scss` starts as a verbatim copy of the file
named in `data-model.md` Component.baseline and is converted with research R-05 rules 1–6;
stories have `tags: ['autodocs']` and the exact story list from contracts/components.md "Story
coverage"; tests query by role and label (constitution, Frontend tests).

### Button

- [X] T063 [P] [US3] Copy `specs/001-design-system-foundation/research/base-ui-baseline/button.module.css` to `src/frontend/src/components/ui/Button/Button.module.scss` and convert it (R-05): `.Button` base with `@include brutal-surface; @include brutal-interactive; @include focus-ring;`, `--font-weight-bold`, inline padding from `--space-*`, `gap: var(--space-2)`; variant classes `.primary`, `.secondary`, `.ghost`, `.danger` per the contracts/components.md "Button" variant table (ghost: transparent border and no shadow at rest; on hover the ghost-hover fill, border color and hard shadow appear with the lift, and active presses into the shadow like the other variants; danger: outlined, never filled red); size classes `.sm`/`.md`/`.lg` with `--control-height-*`, `--font-size-*` and `--icon-size-*`; `.fullWidth`; `.square` (inline size = block size) for IconButton; `.spinner` rotation via `@keyframes` with `animation: <name> calc(var(--duration-slow) * 4) linear infinite` (no spinner token; 960ms at the default scale), set to `animation: none` inside `@include reduced-motion`; `.srOnly` with `@include visually-hidden`; `.external` icon sizing for ButtonLink (`data-model.md` Component.variants / states)
- [X] T064 [P] [US3] Write `src/frontend/src/components/ui/Button/Button.test.tsx` per contracts/components.md "Button" test obligations: renders a `button` by role and name; each variant gets a distinct class; a disabled button does not call `onClick`; a loading button keeps focus, ignores clicks and exposes `aria-busy="true"`; Enter and Space activate it; `type` defaults to `button`; icons are `aria-hidden`; danger renders the `CircleAlert` icon
- [X] T065 [US3] Implement `src/frontend/src/components/ui/Button/Button.tsx` and `src/frontend/src/components/ui/Button/index.ts` with `ButtonProps` from contracts/components.md "Button" on Base UI `Button`: defaults `variant='primary'`, `size='md'`, `type='button'`; `iconStart`/`iconEnd` wrapped `aria-hidden`; danger prepends `CircleAlert`; loading per contracts "Loading behaviour" (`disabled` + `focusableWhenDisabled`, `aria-busy`, label in a `<span id>` referenced by `aria-labelledby`, `LoaderCircle` with `.spinner` replacing `iconStart`); `className` merged after module classes. Import `Size` and `ButtonVariant` from `@/components/ui/types` (created in T042). T064 passes (`data-model.md` Component.name, Component.variants / states)
- [X] T066 [US3] Create `src/frontend/src/components/ui/Button/Button.stories.tsx`: Primary, Secondary, Ghost, Danger, Sizes, WithIcons, FullWidth, Disabled, Loading, LongLabel, AllStates; add a `play` function on Primary that tabs to the button, checks focus and presses Enter and Space

### IconButton

- [X] T067 [P] [US3] Write `src/frontend/src/components/ui/Button/IconButton.test.tsx` per contracts/components.md "IconButton": the accessible name equals `label`; the icon is `aria-hidden`; default variant class is `secondary`; it has the square class; a `// @ts-expect-error` render without `label` proves the prop is required; a danger IconButton renders only its own icon (no `CircleAlert`); a loading IconButton keeps its name, exposes `aria-busy="true"` and ignores clicks
- [X] T068 [US3] Implement `src/frontend/src/components/ui/Button/IconButton.tsx` with `IconButtonProps` from contracts/components.md on top of `Button.module.scss` (`.square`), `label` → `aria-label`, `variant` default `secondary`; danger uses the outlined danger styles without adding `CircleAlert`; loading replaces `icon` with the `LoaderCircle` spinner and keeps `aria-label` (no `aria-labelledby` span), with `disabled`, `focusableWhenDisabled` and `aria-busy` as in Button (contracts/components.md "IconButton"); export it from `src/frontend/src/components/ui/Button/index.ts`. T067 passes (`data-model.md` Component.name, Component.variants / states)
- [X] T069 [US3] Create `src/frontend/src/components/ui/Button/IconButton.stories.tsx`: Default, Variants, Sizes, Disabled, Loading, using lucide sample icons; a `play` function on Default tabs to it, checks the accessible name equals `label`, and presses Enter and Space against an `fn()` `onClick` spy; a Sizes `play` function asserts the `sm` button renders at least 24×24 CSS pixels

### ButtonLink

- [X] T070 [P] [US3] Write `src/frontend/src/components/ui/Button/ButtonLink.test.tsx`: role `link` with the given name and `href`; variant/size classes from the shared module; `external` adds `target="_blank"`, `rel="noopener noreferrer"`, an `aria-hidden` `ArrowUpRight` icon and "(opens in a new tab)" in the accessible name; a `render` element (for example a custom `<a>`) receives the classes and children
- [X] T071 [US3] Implement `src/frontend/src/components/ui/Button/ButtonLink.tsx` with `ButtonLinkProps` from contracts/components.md on Base UI `useRender` with default tag `a`, reusing `Button.module.scss` (no disabled state; research R-02 explains why it is not Button `render`); export it from `src/frontend/src/components/ui/Button/index.ts`. T070 passes (`data-model.md` Component.name, Component.variants / states)
- [X] T072 [US3] Create `src/frontend/src/components/ui/Button/ButtonLink.stories.tsx`: Default, Variants, External, LongLabel (the label wraps with no overflow); a `play` function on Default tabs to the link and checks its name and focus

### Link

- [X] T073 [P] [US3] Create `src/frontend/src/components/ui/Link/Link.module.scss` from semantic HTML (no Base UI baseline) per contracts/components.md "Link": `.inline` inherits font size, `--color-link`, underline always present, hover inside `@media (hover: hover)` uses `--color-link-hover` and `text-decoration-thickness: var(--border-width)`; `:active` uses `--color-on-highlight` on `--color-highlight` with no outline (contracts/components.md "Interaction states"; documented exception to "pressed into its shadow", plan.md Complexity Tracking); `.standalone` with `--font-weight-bold` and `--font-size-md`; `:visited` keeps the unvisited color; `:focus-visible` uses `focus-ring` plus `--color-focus-bg` background and `--color-text`; `.icon` sized with `--icon-size-sm`; `.srOnly` with `visually-hidden` (`data-model.md` Component.variants / states)
- [X] T074 [P] [US3] Write `src/frontend/src/components/ui/Link/Link.test.tsx`: role `link` with name; default `inline` class, `standalone` class when set; `external` behaviour as in T070; the `render` prop hands styling to a custom element; keyboard Tab reaches it
- [X] T075 [US3] Implement `src/frontend/src/components/ui/Link/Link.tsx` and `src/frontend/src/components/ui/Link/index.ts` with `LinkProps` from contracts/components.md on Base UI `useRender`. T074 passes (`data-model.md` Component.name, Component.variants / states)
- [X] T076 [US3] Create `src/frontend/src/components/ui/Link/Link.stories.tsx`: Inline (inside a paragraph), Standalone, External, LongText; a `play` function on Inline tabs to the link and checks it has focus

### Field, TextField and Input

- [X] T077 [P] [US3] Copy `specs/001-design-system-foundation/research/base-ui-baseline/field.module.css` and the input rules of `input.module.css` into `src/frontend/src/components/ui/Field/Field.module.scss` and convert them (R-05): `.Root`, `.Label` (with `.required` asterisk), `.Control`/`.Input` with `@include brutal-surface(sm)` and `focus-ring`, sizes via `--control-height-*`, placeholder `--color-text-placeholder`, `@media (any-pointer: coarse)` font size `--font-size-md` kept (rule 5); invalid state `[data-invalid]` with `--color-danger` border and `@include brutal-shadow(sm, $inset: danger)`; disabled colors from `--color-disabled-*`; hover inside `@media (hover: hover)` on `:not([data-disabled]):not([data-focused])` grows the hard shadow with `@include brutal-shadow(md)` (`brutal-shadow(md, $inset: danger)` when invalid) without translating, and there is no separate `:active` style (documented exception, contracts/components.md "Interaction states" and plan.md Complexity Tracking); `.Description` muted; `.Error` with icon + `--color-danger` text; long labels and errors wrap (`overflow-wrap: anywhere`) (`data-model.md` Component.variants / states)
- [X] T078 [P] [US3] Write `src/frontend/src/components/ui/Field/Field.test.tsx` per contracts/components.md "Field" test obligations, covering `TextField`, the compound parts and `Input`: clicking the label focuses the control; `getByRole('textbox', { name })` works; the description id is in `aria-describedby`; an invalid field shows the error text, the control has `aria-invalid="true"` and references the error; a disabled field is not editable; a required field has `required` and the label asterisk is `aria-hidden`; `Input` with `aria-label` is found by role
- [X] T079 [US3] Implement `src/frontend/src/components/ui/Field/Field.tsx` (styled wrappers `Field.Root`, `Field.Label` with `required`, `Field.Control` with `size`, `Field.Description`, `Field.Error` with `CircleAlert`), `src/frontend/src/components/ui/Field/Input.tsx` (Base UI `Input` with `size`), `src/frontend/src/components/ui/Field/TextField.tsx` (`TextFieldProps` from contracts/components.md; `error` sets `invalid` on `Field.Root` and renders `Field.Error` with `match`) and `src/frontend/src/components/ui/Field/index.ts`. T078 passes (`data-model.md` Component.name, Component.variants / states)
- [X] T080 [US3] Create `src/frontend/src/components/ui/Field/Field.stories.tsx`: Default, WithDescription, Required, Invalid, Disabled, Sizes, LongLabelAndError, Composed; a story decorator caps width (R-17), the component itself has no fixed width; a `play` function types into Default and tabs out

### Checkbox

- [X] T081 [P] [US3] Copy `specs/001-design-system-foundation/research/base-ui-baseline/checkbox.module.css` to `src/frontend/src/components/ui/Checkbox/Checkbox.module.scss` and convert it (R-05): `.Label` row layout with `gap: var(--space-2)` and wrapping text; `.Checkbox` box `--checkbox-size` (1.5rem, meets the 24×24 target on its own) with `@include brutal-surface(sm, none)`, `@include brutal-interactive(sm)` (hover lift and press into the `sm` shadow on the box only) and `focus-ring`; `[data-checked]`/`[data-indeterminate]` fill `--color-control-checked`; `.Indicator` uses `color: var(--color-on-control-checked)` and `currentColor` for the icon so it survives forced colors (R-06); `[data-invalid]` border `--color-danger`; disabled from `--color-disabled-*` (`data-model.md` Component.variants / states)
- [X] T082 [P] [US3] Write `src/frontend/src/components/ui/Checkbox/Checkbox.test.tsx` per contracts/components.md "Checkbox" test obligations: a click on the box and on the label toggles it, and so does Space; `checked`, `indeterminate` (`aria-checked="mixed"`) and `disabled` are exposed; the error is associated through `aria-describedby`
- [X] T083 [US3] Implement `src/frontend/src/components/ui/Checkbox/Checkbox.tsx` and `src/frontend/src/components/ui/Checkbox/index.ts` with `CheckboxProps` from contracts/components.md: `Field.Root` > `Field.Label` > Base UI `Checkbox.Root` + `Checkbox.Indicator` (`Check`, or `Minus` when indeterminate, both `aria-hidden`) + label text, then optional `Field.Description`/`Field.Error` reused from `@/components/ui/Field` (depends on T079). T082 passes (`data-model.md` Component.name, Component.variants / states)
- [X] T084 [US3] Create `src/frontend/src/components/ui/Checkbox/Checkbox.stories.tsx`: Unchecked, Checked, Indeterminate, Disabled, Invalid, WithDescription, LongLabel; a `play` function toggles with Space; the same `play` function asserts the box's rendered size is at least 24×24 CSS pixels

### Switch

- [X] T085 [P] [US3] Copy `specs/001-design-system-foundation/research/base-ui-baseline/switch.module.css` to `src/frontend/src/components/ui/Switch/Switch.module.scss` and convert it (R-05): `.Switch` track `--switch-width` × `--switch-height` with `@include brutal-surface(sm)`, `@include brutal-interactive(sm)` (hover lift and press on the track only) and `focus-ring`; `.Thumb` square (`--radius-none`), `--color-control-thumb` fill, own border so it stays visible in forced colors; `[data-checked]` track `--color-primary`, thumb `translate` to the end and `--color-surface` fill, so position and fill both change; transition on `--duration-fast` (zero under reduced motion by token); disabled from `--color-disabled-*`; label row as in Checkbox (`data-model.md` Component.variants / states)
- [X] T086 [P] [US3] Write `src/frontend/src/components/ui/Switch/Switch.test.tsx` per contracts/components.md "Switch" test obligations: role `switch` with name; click, label click and Space toggle it; `aria-checked` reflects the state; disabled ignores input; the description is in `aria-describedby`
- [X] T087 [US3] Implement `src/frontend/src/components/ui/Switch/Switch.tsx` and `src/frontend/src/components/ui/Switch/index.ts` with `SwitchProps` from contracts/components.md: `Field.Root` > `Field.Label` > Base UI `Switch.Root` + `Switch.Thumb` + label text, then optional `Field.Description` from `@/components/ui/Field` (depends on T079). T086 passes (`data-model.md` Component.name, Component.variants / states)
- [X] T088 [US3] Create `src/frontend/src/components/ui/Switch/Switch.stories.tsx`: Off, On, Disabled, WithDescription, LongLabel; a `play` function toggles with Space

### Card

- [X] T089 [P] [US3] Create `src/frontend/src/components/ui/Card/Card.module.scss` from semantic HTML per contracts/components.md "Card": `.Root` with `@include brutal-surface(md)` and padding `--space-5`; `.Header`, `.Title`, `.Body`, `.Footer` spacing from `--space-*`; `.interactive` with `position: relative`, hover lift (translate by `--shadow-lift` plus `@include brutal-shadow(md, $raised: true)`) and active press (translate by `--shadow-offset` plus `@include brutal-shadow(none)`) driven by `:has(a:hover)`/`:has(a:active)` (hover inside `@media (hover: hover)`), with no `box-shadow` written directly; focus ring on the root through `:has(a:focus-visible)`, the link's own outline removed only in that case; `.Link::after` stretched over the root; other interactive descendants get `position: relative; z-index: var(--z-raised)`; nesting ≤ 3 (`data-model.md` Component.variants / states)
- [X] T090 [P] [US3] Write `src/frontend/src/components/ui/Card/Card.test.tsx` per contracts/components.md "Card" test obligations: an interactive card exposes exactly one link whose name is the title; the card is one Tab stop (plus the secondary action in InteractiveWithSecondaryAction); `Card.Title` renders `h3` by default and `h2`/`h4` by `level`; a static card exposes no link
- [X] T091 [US3] Implement `src/frontend/src/components/ui/Card/Card.tsx` and `src/frontend/src/components/ui/Card/index.ts`: compound `Card.Root` (`interactive`, `render` via `useRender`, default `div`), `Card.Header`, `Card.Title` (`level` 2 | 3 | 4, default 3), `Card.Body`, `Card.Footer`, `Card.Link` (wraps `Link` from `@/components/ui/Link` without `variant`, adds the stretched class; depends on T075). T090 passes (`data-model.md` Component.name, Component.variants / states)
- [X] T092 [US3] Create `src/frontend/src/components/ui/Card/Card.stories.tsx`: Static, WithHeaderFooter, Interactive, InteractiveWithSecondaryAction, LongContent; a `play` function on Interactive checks that one Tab lands on the card link and the next Tab leaves the card, and one on InteractiveWithSecondaryAction checks the Tab order link → secondary action

### Review

- [X] T093 [US3] Validate US3 from `src/frontend`: `npm run test` (unit and storybook projects) and `npm run lint` are green; every story in contracts/components.md "Story coverage" exists; walk quickstart §4 steps 1–4 for each component in Storybook and confirm every cell of the contracts/components.md "Interaction states" table is visible
- [X] T094 [US3] **Checkpoint B**: ask the developer with `AskUserQuestion` to review the components in Storybook, one question per component (Button, IconButton, ButtonLink, Link, Field/TextField/Input, Checkbox, Switch, Card, Logo) with options `approved` and `changes-requested`. Record each answer, date and notes in `specs/001-design-system-foundation/review.md` following `data-model.md` Component.review status. Fix each `changes-requested` component, set it back to `pending`, re-run T093 and ask again until every row is `approved`

**Checkpoint**: All primitives are built, tested and approved.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: The app placeholder, the guards and the quickstart gates

- [X] T095 Replace the placeholder in `src/frontend/src/App.tsx` with a `<main>` showing the labelled `Logo` (`title="Drozdimate"`) and a primary `Button` (R-18); both are `approved` in `specs/001-design-system-foundation/review.md` by now
- [X] T096 [P] Run the raw-value guard from quickstart §2: add `color: #fff;` and `padding: 4px;` to `src/frontend/src/components/ui/Card/Card.module.scss` and `--test-size: 2px;` to `src/frontend/src/styles/tokens/_scales.scss`, confirm `npm run lint:css` reports `color-no-hex` and `unit-disallowed-list` errors in both files, revert; confirm `grep -rnE "[0-9.]px\b" src/styles src/components --include=*.scss` in `src/frontend` finds nothing (SC-002)
- [X] T097 [P] Run quickstart §4 steps 5–7 across every component story and Foundations page in `src/frontend`: reduced motion (instant transitions, static spinner), forced colors (borders, focus ring, checkbox tick, switch thumb visible), 320px viewport and 200% zoom with no horizontal page overflow (SC-008), the same overflow check at 768px (tablet) and 1280px (desktop) viewports (constitution, Responsive design), default browser font size 24 scales every border, shadow and control, and every interactive target is at least 24×24 CSS pixels at 320px width (spec Edge Cases, WCAG 2.5.8). Fix any failure in the affected `*.module.scss`
- [X] T098 [P] Check the font payload in a production build of `src/frontend` (`npm run build`, inspect `dist/assets`): Space Grotesk plus one Space Mono style ≤ 250 KB (plan Performance Goals). If it is over, report it to the developer with the WOFF2 option from R-09 instead of converting silently
- [X] T099 [P] Run the `/stop-slop` skill over `src/frontend/src/storybook/foundations/*.mdx` and the comments in `src/frontend/src/styles/**/*.scss` and `src/frontend/src/components/ui/**/*.tsx` (constitution VIII)
- [ ] T100 Run the quickstart gates: §1 from `src/frontend` (`npm run lint`, `npm run build`, `npm run test`, `npm run build-storybook`) and from the repository root (`dotnet build src/Drozdimate.slnx`, `dotnet test src/Drozdimate.slnx`; if the Tests database is not published, ask the developer per constitution III instead of skipping silently), all exit 0 with no new warnings, and §5 app smoke check (`npm run dev` or the Aspire AppHost: title "Drozdimate", bird favicon, Logo and primary Button in Space Grotesk on the paper background, `<html data-theme="light">`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies. T001 first; T002–T013 after it.
- **Foundational (Phase 2)**: depends on Setup. Blocks all user stories.
- **US1 (Phase 3)**: depends on Foundational.
- **US2 (Phase 4)**: depends on US1 (the pages render US1's tokens; Logo uses its scales).
- **US3 (Phase 5)**: depends on US1 (tokens, mixins) and on US2 Checkpoint A (T062), because the
  plan freezes the palette before component styling starts.
- **Polish (Phase 6)**: depends on Checkpoint B (T094).

### User Story Dependencies

- **US1 (P1)**: independent after Phase 2. It is the MVP.
- **US2 (P2)**: needs US1. Can be demonstrated without US3.
- **US3 (P3)**: needs US1 and the approved Foundations from US2.

### Within each phase

- Setup: T003 before T009 (Vitest reuses the Vite alias and loadPaths). T008 before T009. T001
  and T010 both edit `package.json`, so they run in sequence. T011 before T012.
- US1: T016/T017 (tests) before T018–T021. T019 before T021. T023–T027 before T028. T028 before
  T030. T019–T031 before T032. T032 before T033.
- US2: T035 before T037. T036 before T042. T037 before T044–T051. T042 before T043 and T051.
  T039 before T040. Blocks before their MDX page and before T052. T061 before T062.
- US3: in each component, test and module first ([P]), then the `.tsx`, then the stories.
  T065 before T068 and T071 (they extend `Button/index.ts` and reuse Button's types). T079
  before T083 and T087. T075 before T091. All components before T093; T093 before T094.

### Parallel Opportunities

- Setup: T004, T005, T006, T007, T011 together after T001.
- US1: T016 and T017; then T019, T020, T022, T023, T024, T025, T026, T027, T029, T031 (all
  different files).
- US2: T035 and T036; T039 and T041; after T037, the eight blocks T044–T051; then the block
  stories T052 and the eight MDX pages T053–T060.
- US3: every `[P]` module and test task (T063, T064, T067, T070, T073, T074, T077, T078, T081,
  T082, T085, T086, T089, T090) can start together after T062. Link, Field and Card tracks can
  run alongside the Button track; Checkbox and Switch `.tsx` wait for Field.

---

## Parallel Example: User Story 1

```text
# Tests first, together:
Task: "T016 Write contrast.test.ts in src/frontend/src/storybook/foundations/"
Task: "T017 Write light.test.ts in src/frontend/src/styles/tokens/themes/"

# Then token, font and mixin files, together:
Task: "T019 _palette.scss in src/frontend/src/styles/tokens/"
Task: "T020 _scales.scss in src/frontend/src/styles/tokens/"
Task: "T022 _fonts.scss in src/frontend/src/styles/"
Task: "T024 _brutal.scss in src/frontend/src/styles/mixins/"
Task: "T025 _focus.scss in src/frontend/src/styles/mixins/"
```

## Parallel Example: User Story 2

```text
# After tokens.ts (T037) and Logo.tsx (T042):
Task: "T044 ColorPalette block"   Task: "T045 SemanticColors block"
Task: "T046 TypeScale block"      Task: "T047 SpacingScale block"
Task: "T048 BorderShadow block"   Task: "T049 RadiusScale block"
Task: "T050 MotionScale block"    Task: "T051 LogoUsage block"
```

## Parallel Example: User Story 3

```text
# After Checkpoint A, one track per component folder:
Task: "T063 Button.module.scss"   Task: "T064 Button.test.tsx"
Task: "T073 Link.module.scss"     Task: "T074 Link.test.tsx"
Task: "T077 Field.module.scss"    Task: "T078 Field.test.tsx"
Task: "T089 Card.module.scss"     Task: "T090 Card.test.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: Setup.
2. Phase 2: Foundational.
3. Phase 3: US1.
4. **Stop and validate** with T034: tokens, theme, fonts and mixins work in the app, and every
   contrast pair passes.

### Incremental Delivery

1. Setup + Foundational → green toolchain.
2. US1 → the app renders the brand foundation (MVP).
3. US2 → the workshop shows it; **Checkpoint A** freezes the palette with the developer.
4. US3 → components one folder at a time; **Checkpoint B** records each approval.
5. Polish → quickstart gates green; the feature is done when every `review.md` row is `approved`.

### Parallel Team Strategy

After Checkpoint A, the component folders are independent enough for one developer per track:
Button (+IconButton, ButtonLink), Link (then Card), Field (then Checkbox and Switch).

---

## Notes

- `[P]` tasks touch different files and have no dependency on an unfinished task.
- `[Story]` maps each task to its user story for traceability.
- Write each test first and confirm it fails.
- Commit after each task or logical group.
- Decisions the documents leave open (a peer conflict, a payload over budget, a lint rule that
  blocks a contract) go to the developer with `AskUserQuestion` (constitution VII).
