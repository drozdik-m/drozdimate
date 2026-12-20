# Quickstart: validate the Design System Foundation

Run guide that proves the feature works end to end. Commands run from `src/frontend` unless noted.
Expected results reference the spec's success criteria (SC-xxx) and the contracts.

## Prerequisites

- Node `^22.22.2 || >=24.15.0` (jsdom 31 and stylelint 18 need it; see research R-01), npm 9+.
- Dependencies installed: `npm install`.
- One-time browser for story tests: `npx playwright install chromium`.

## 1. Gates (constitution quality gates)

```powershell
npm run lint        # ESLint (jsx-a11y-x, storybook, react-hooks) + Stylelint
npm run build       # tsc -b && vite build
npm run test        # Vitest projects: unit (jsdom) + storybook (Chromium)
npm run build-storybook
```

From the repository root:

```powershell
dotnet build src/Drozdimate.slnx
dotnet test src/Drozdimate.slnx
```

Expected: all six exit 0 with no warnings introduced by this feature.

## 2. Raw-value guard (SC-002, FR-029)

Temporarily add `color: #fff;` and `padding: 4px;` to any `src/components/ui/**/*.module.scss`,
and `--test-size: 2px;` to `src/styles/tokens/_scales.scss`. Then run `npm run lint:css`.

Expected: Stylelint reports `color-no-hex` and `unit-disallowed-list` errors in the component, and
a `unit-disallowed-list` (`px`) error in the token file. Revert the changes.

Also check that `grep -rnE "[0-9.]px\b" src/styles src/components --include=*.scss` finds nothing
(constitution 1.3.0, Units).

## 3. Foundation pages (User Story 2)

```powershell
npm run storybook   # http://localhost:6006
```

Check:

| Page | Expected |
|---|---|
| Workshop chrome | Drozdimate bird logo and title in the sidebar; brand colors (FR-015) |
| Foundations/Colors | Every `--palette-*` swatch with name and hex; every `--color-*` role with its resolved value and contrast ratio + pass/fail; all essential pairs pass (SC-001) |
| Foundations/Typography | Sizes xs–3xl and weights 400/500/700 in Space Grotesk; mono sample in Space Mono; Czech sample "Příliš žluťoučký kůň úpěl ďábelské ódy" renders without fallback glyphs |
| Foundations/Spacing, Borders & Shadows, Radii, Motion | One entry per token; shadow demo shows rest, hover, pressed, focus |
| Foundations/Logo | Logo on page background, on primary, on ink; sizes sm/md/lg |
| Accessibility panel | 0 violations on every page and story (SC-003). Foundation blocks are checked automatically through the `Foundations/Blocks` stories, because docs pages are not part of `npm run test:storybook` |

**Live-token check (FR-014, SC-005)**: change `--color-primary` in
`src/styles/tokens/themes/_light.scss` to `var(--palette-ink-700)` and save. The Colors page and every
primary Button story update after HMR without other edits. Revert the change.

## 4. Components (User Story 3)

For each of Button, ButtonLink, IconButton, Link, Field/TextField, Checkbox, Switch, Card and Logo,
open its stories and verify against [contracts/components.md](./contracts/components.md):

1. Every listed story exists (FR-026).
2. **Keyboard only** (SC-004): Tab reaches each control with a visible ink focus ring (`--focus-width`). Enter or
   Space activates buttons. Space toggles Checkbox and Switch. An interactive Card is one Tab stop.
3. **Mouse**: hover lifts (on devices with hover), and pressing moves the element into its shadow.
   Two documented exceptions (plan.md Complexity Tracking): a text input keeps still on hover and
   press (the shadow grows and the focus ring is the press feedback), and a Link shows the
   highlight background on press.
4. **Not color alone**: invalid Field shows an icon and message, danger Button shows an icon and is
   outlined, Switch thumb changes position, and links are underlined.
5. **Reduced motion**: enable "Emulate CSS prefers-reduced-motion: reduce" in DevTools.
   Transitions are instant and the loading spinner does not rotate.
6. **Forced colors**: DevTools → Rendering → "Emulate forced-colors: active". Borders, focus ring,
   checkbox tick and switch thumb remain visible.
7. **Small screens and zoom** (SC-008): viewport 320px wide, and browser zoom 200%. No horizontal
   page overflow, and long labels wrap. Repeat the overflow check at a tablet (768px) and a
   desktop (1280px) viewport. Also raise the browser's default font size to 24 in
   settings: borders, shadows, focus rings and controls all scale with it, because every length
   is in rem.

## 5. App smoke check

From the repo root, start the Aspire AppHost (`dotnet run --project src/Drozdimate.AppHost`) or
run `npm run dev` in `src/frontend`.

Expected: the page title is "Drozdimate", the bird favicon appears in the tab, the placeholder page
shows the Logo and a primary Button in Space Grotesk on the warm paper background, and
`<html data-theme="light">` is present.

## 6. Review checkpoint (FR-028, SC-007)

The agent asks the developer (via `AskUserQuestion`) to review each component in Storybook. The
outcome per component is recorded in `specs/001-design-system-foundation/review.md` as `approved`
or `changes-requested`. The feature is done only when every row is `approved`.
