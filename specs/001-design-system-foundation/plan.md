# Implementation Plan: Design System Foundation

**Branch**: `001-design-system-foundation` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-design-system-foundation/spec.md`

## Summary

Build the frontend's design-system foundation in `src/frontend`:

- **Tokens and theme**: a two-tier token set (palette + semantic) and one light theme. The palette
  comes from the brand crimson `#C31432` and plum `#240B36`, plus warm paper neutrals, one yellow
  highlight, and success/warning/info colors.
- **Mixins**: Neo-Brutalist SCSS mixins (0.125rem ink border, hard 0.25rem ink shadow,
  press-into-shadow interaction, 0.1875rem focus ring). Every length is in relative units, never
  `px` (constitution 1.3.0).
- **Fonts**: self-hosted Space Grotesk and Space Mono.
- **Storybook 11**: branded with the bird logo, with eight foundation pages that read tokens live
  from the loaded style sheets.
- **Primitives**: Button, ButtonLink, IconButton, Link, Field/TextField, Checkbox, Switch, Card and
  Logo.
  - Each Base UI-backed component starts from the Base UI docs' CSS Modules demo, saved in
    [`research/base-ui-baseline/`](./research/base-ui-baseline/README.md).
  - Each is converted to tokens and mixins, covered by stories, RTL interaction tests and axe
    checks in browser-mode Vitest.
  - Each passes a developer review checkpoint before any feature uses it.

## Technical Context

**Language/Version**: TypeScript ~5.9 (strict), SCSS via `sass-embedded` 2.1, React 19.2

**Primary Dependencies**: Vite 8.2, `@base-ui/react` 1.9, `lucide-react` 1.94, Storybook 11.0
(`react-vite`, `addon-docs`, `addon-a11y`, `addon-vitest`). Versions and peer checks are in
[research R-01](./research.md#r-01-package-versions-and-compatibility).

**Storage**: N/A (static assets only: fonts, logo)

**Testing**: Vitest 5.1 in two projects. `unit` uses jsdom, React Testing Library and user-event.
`storybook` runs in browser mode with Playwright Chromium and the axe checks.

**Target Platform**: Evergreen browsers (latest Chrome, Edge, Firefox, Safari), mobile and desktop.
The app is served by `Drozdimate.Server` (wwwroot) and run in dev through the Aspire AppHost.

**Project Type**: Web application, frontend only. The server and database are untouched.

**Performance Goals**: Fonts use `font-display: swap`; total font payload ≤ 250 KB for the text
face plus one mono style on first use. Icons are tree-shaken per icon. No runtime CSS-in-JS.

**Constraints**: WCAG 2.2 AA; relative units only (no `px` in any style or token); no raw values
in component styles; no `!important`; nesting ≤ 3; no
`any`; mobile-first; `prefers-reduced-motion` and forced-colors respected.

**Scale/Scope**: About 145 tokens (43 palette, 43 semantic, 58 scale), 7 mixins, 9 components (with compound parts), 8 foundation
pages, about 55 stories.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
|---|---|---|
| Business rules in domain; aggregates always valid (I) | N/A | No domain code |
| Commands/queries, separate API contracts (II) | N/A | No server code |
| Schema in SQL project + user publish checkpoint (III) | N/A | No schema change |
| Unit tests for domain, integration tests for endpoints (IV) | N/A for server. Frontend: interactive components tested with Vitest (IV) | R-13, contracts "Test obligations" |
| Endpoint auth policies (Auth) | N/A | No endpoints |
| UI components listed, Storybook, review checkpoint before pages (V) | Pass | contracts/components.md, quickstart §6, `review.md` status log |
| Generated API types, TanStack Query, no `any`, no business rules in components (VI) | Pass | No API use. Strict TS, `no-explicit-any` stays an error. Components are presentation-only |
| Open decisions asked, not assumed (VII) | Pass | Spec clarifications (4) + plan questions (icons, danger tone, tooling), all answered 2026-12-17 |
| English, objective comments (VIII) | Pass | All artifacts English; Czech only as diacritics sample text |
| Frontend stack table (Base UI, SCSS Modules, Storybook + a11y, Vitest/RTL, ESLint jsx-a11y) | Pass, with one note | `eslint-plugin-jsx-a11y-x` is used instead of `eslint-plugin-jsx-a11y`, because the latter declares no ESLint 10 support. Same rule set, approved by the developer (R-14) |
| Design system: tokens in `src/styles/tokens`, two tiers, `[data-theme]`, fixed scales, mixins in `src/styles/mixins`, one border width, one shadow pattern (Design system) | Pass | R-04, R-06, data-model.md, contracts/styles.md |
| Units: relative only, no `px` in styles or tokens (Design system > Units, 1.3.0) | Pass | data-model V-6 and scale table in rem; Stylelint `unit-disallowed-list: [px]` on all `.scss` (R-14); Base UI baseline `px` converted (R-05 rule 6) |
| SCSS: module per component, minimal globals, nesting ≤ 3, no `!important` (SCSS) | Pass | Stylelint rules (R-14). Reduced motion done with tokens, not `!important` |
| Accessibility rules | Pass | Contrast table (R-07), focus ring, required labels, a11y test = error |
| Responsive: breakpoints once + mixin, no overflow | Pass | `_breakpoints.scss` + `up()`, quickstart §4.7 |
| Frontend structure (`components/ui`, `styles/`, `assets/`) | Pass | Project Structure below. Two folders outside the constitution tree: `src/storybook/` (workshop-only code, never imported by the app) and `src/test/` (Vitest setup) |
| Visual rules: active = pressed into its shadow | Pass, with two exceptions | Text input and Link, both in Complexity Tracking and approved by the developer |
| Quality gates (`dotnet build`, `dotnet test`, npm gates) | Pass | No .NET code changes, but T100 still runs `dotnet build` and `dotnet test` on `src/Drozdimate.slnx` |

**Gate result (pre-research)**: PASS. No unjustified violations.

**Gate result (post-design)**: PASS. Phase 1 added no new dependencies or structure beyond the
items above. The jsx-a11y fork note is the only deviation from the stack table's literal wording,
and the developer approved it.

## Project Structure

### Documentation (this feature)

```text
specs/001-design-system-foundation/
├── spec.md
├── plan.md                 # this file
├── research.md             # Phase 0 decisions R-01…R-18
├── data-model.md           # tokens, theme, mixins, components, foundation pages
├── quickstart.md           # validation run guide
├── contracts/
│   ├── components.md       # props, states, story coverage, test obligations
│   └── styles.md           # global entry, mixins, Storybook preview contract
├── research/
│   └── base-ui-baseline/   # verbatim Base UI CSS Modules demos (reference only)
├── assets/                 # moved to src/frontend during implementation (R-09, R-10)
├── checklists/requirements.md
├── review.md               # created during implementation: component review log
└── tasks.md                # /speckit-tasks output
```

### Source Code (repository root)

```text
src/frontend/
├── .storybook/
│   ├── main.ts                 # framework react-vite, addons, stories globs, staticDirs: ['../public']
│   ├── manager.ts              # brand theme (logo, colors, font)
│   ├── preview.ts              # imports src/styles/index.scss, data-theme decorator, a11y.test='error'
│   └── vitest.setup.ts         # setProjectAnnotations for the storybook test project
├── public/
│   ├── favicon.svg             # ink bird, dark-scheme aware (replaces Aspire.png, github.svg)
│   └── brand-mark.svg          # ink bird, no scheme switch; Storybook brandImage on the light sidebar
├── src/
│   ├── assets/
│   │   ├── brand/bird.svg      # original logo (git mv from specs assets)
│   │   └── fonts/
│   │       ├── space-grotesk/  # SpaceGrotesk-VariableFont_wght.ttf, OFL.txt
│   │       └── space-mono/     # SpaceMono-{Regular,Bold,Italic,BoldItalic}.ttf, OFL.txt
│   ├── styles/
│   │   ├── index.scss          # global entry (order in contracts/styles.md)
│   │   ├── _fonts.scss
│   │   ├── _reset.scss
│   │   ├── _base.scss
│   │   ├── _typography.scss
│   │   ├── _breakpoints.scss   # $breakpoints map + up()
│   │   ├── _mixins.scss        # @forward of mixins/*
│   │   ├── tokens/
│   │   │   ├── _palette.scss
│   │   │   ├── _scales.scss
│   │   │   └── themes/
│   │   │       ├── _light.scss # semantic tier; inside tokens/ per constitution (Design system > Tokens)
│   │   │       └── light.test.ts # theme sets every role, only --color-*, contrast pairs pass
│   │   └── mixins/
│   │       ├── _brutal.scss    # brutal-surface, brutal-interactive
│   │       ├── _focus.scss     # focus-ring
│   │       ├── _a11y.scss      # visually-hidden
│   │       └── _motion.scss    # reduced-motion
│   ├── components/
│   │   └── ui/
│   │       ├── types.ts        # shared Size, ButtonVariant
│   │       ├── Button/         # Button, ButtonLink (shared module), IconButton
│   │       ├── Link/
│   │       ├── Field/          # Field.tsx (compound parts), TextField.tsx, Input.tsx, one shared module
│   │       ├── Checkbox/
│   │       ├── Switch/
│   │       ├── Card/
│   │       └── Logo/
│   │       #  each: <Name>.tsx, <Name>.module.scss, <Name>.stories.tsx, <Name>.test.tsx, index.ts
│   ├── storybook/
│   │   └── foundations/
│   │       ├── *.mdx           # Introduction, Colors, Typography, Spacing, BordersShadows, Radii, Motion, Logo
│   │       ├── blocks/         # ColorPalette, SemanticColors, TypeScale, … (React doc blocks, each with its own .module.scss)
│   │       ├── Foundations.stories.tsx  # one story per block, so axe runs on them (docs pages are not tested)
│   │       ├── tokens.ts       # live token reader (document.styleSheets + getComputedStyle)
│   │       ├── tokens.test.ts
│   │       ├── contrast.ts     # WCAG luminance + ratio
│   │       └── contrast.test.ts
│   ├── test/setup.ts           # jest-dom/vitest, cleanup
│   ├── App.tsx                 # placeholder: Logo + Button (R-18)
│   └── main.tsx                # imports styles/index.scss
├── index.html                  # title Drozdimate, favicon.svg, <html data-theme="light">
├── vite.config.ts              # scss loadPaths, @ alias
├── vitest.config.ts            # projects: unit, storybook
├── stylelint.config.mjs
├── eslint.config.js            # + jsx-a11y-x, storybook
└── package.json                # scripts: lint, lint:js, lint:css, test, test:unit, test:storybook, storybook, build-storybook
```

IconButton lives in the `Button/` folder because it shares Button's module and states. It has its
own `IconButton.tsx`, stories and tests, and is exported from `components/ui/Button/index.ts`.

**Structure Decision**: Frontend-only change inside the existing `src/frontend` Vite app. It
follows the constitution's frontend tree (`components/ui`, `styles/`, `assets/`). Storybook-only
code lives in `src/storybook/`, which the app never imports, so it stays out of the production
bundle. No new .NET projects. `Drozdimate.AppHost` already runs the Vite app and needs no change.

## Implementation order and checkpoints

1. **Setup**: dependencies (R-01), Vite/TS config (alias, loadPaths), lint configs, Vitest
   projects, Storybook scaffold, template cleanup (R-18), asset moves (R-09, R-10).
2. **Foundation (User Story 1)**: palette, scales, light theme, fonts, reset/base/typography,
   mixins, breakpoints. `contrast.ts` and its tests.
3. **Workshop (User Story 2)**: preview/manager config, `tokens.ts` and tests, doc blocks, eight
   MDX pages, favicon and Logo component (needed by the Logo page and the manager brand).
   **Checkpoint A**: the developer reviews palette, typography and the brutal surface on the
   foundation pages before component styling starts. Palette changes are cheap here.
4. **Components (User Story 3)**: Button → IconButton → ButtonLink → Link → Field/TextField/Input →
   Checkbox → Switch → Card. Each one: copy its baseline CSS, convert it, then write stories and
   tests.
   **Checkpoint B**: the developer reviews all components in Storybook. The results go to
   `review.md`, and the loop repeats until all are `approved`.
5. **Gates**: quickstart §1–§5 green.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| `eslint-plugin-jsx-a11y-x` instead of `eslint-plugin-jsx-a11y` (stack table wording) | The project is on ESLint 10. The original plugin's peer range ends at ESLint 9 | Downgrading ESLint regresses the toolchain. Forcing the install with `--legacy-peer-deps` hides real peer conflicts. The `eslint-community` fork has the same rules and declares ESLint 10 support. The developer approved it on 2026-12-17 |
| Link has no "pressed into its shadow" active state (constitution, Visual rules) | A text link has no border or shadow, so there is nothing to press into. Its active state is the highlight background without the focus ring | Translating inline text on press shifts the line it sits in. A border and shadow around every link would break body text. Approved by the developer on 2026-12-19; see contracts/components.md "Link" |
| Text input has no "pressed into its shadow" active state (constitution, Visual rules) | A click focuses the field, and browsers match `:focus-visible` on text inputs after a click, so the focus ring is the press feedback. Hover still grows the shadow without moving the field | Translating the field while the pointer is down moves the text the user is about to type into. Approved by the developer on 2026-12-19; see contracts/components.md "Interaction states" |
