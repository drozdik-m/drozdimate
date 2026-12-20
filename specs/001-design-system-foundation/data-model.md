# Data Model: Design System Foundation

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

This feature stores no data. Its "entities" are the design-system building blocks from the spec's
Key Entities, defined here with their names, values, relationships and rules.

```text
Palette token ──< referenced by ── Semantic token ──< overridden by ── Theme
       │                                 │
       └── shown on Foundation page      └── used by ── Mixin ──< composed by ── Component
Scale token (space, type, border, shadow, radius, z, motion, size) ── used by Mixin / Component
```

## Rules (apply to every entity)

- **V-1**: Every token is a CSS custom property declared in `src/frontend/src/styles/`. Component
  styles reference semantic or scale tokens only, never palette tokens and never raw values
  (FR-003, FR-029; enforced by Stylelint, see research R-14).
- **V-2**: Token names are kebab-case: `--palette-<family>-<step>`, `--color-<role>[-<state>]`,
  `--<scale>-<step>`.
- **V-3**: Every semantic color is set by the light theme. A theme sets semantic tokens only and
  never redefines palette or scale tokens (FR-005).
- **V-4**: Every text/background and essential-UI/background pair in the "Contrast pairs" table
  passes its WCAG 2.2 AA threshold (FR-006, SC-001). The Colors page displays these ratios live.
- **V-5**: Under `prefers-reduced-motion: reduce`, every `--duration-*` resolves to `0ms`
  (FR-011).
- **V-6**: Every length token uses relative units (constitution 1.3.0, Design system > Units).
  Sizes, borders, shadows and focus rings are in `rem`, and breakpoints are in `rem` inside media
  queries. `px` never appears. Line heights are unitless and durations stay in `ms`. Values that
  were picked in pixels were converted at 1rem = 16px, so 0.125rem renders as 2px at the default
  font size and scales with the user's font size and zoom.

---

## Palette tokens

Prefix `--palette-`. Defined in `src/styles/tokens/_palette.scss` on `:root`.

| Family | Steps (hex) | Brand anchor |
|---|---|---|
| `paper` (warm neutral) | 0 `#FFFFFF` · 50 `#FFF8F0` · 100 `#FBEFE1` · 200 `#F2E2CF` · 300 `#E4CDB3` | — |
| `ink` (plum) | 50 `#F7F2FA` · 100 `#EDE3F3` · 200 `#D8C7E4` · 300 `#B79FCB` · 400 `#8E70A8` · 500 `#6A4D84` · 600 `#4E3266` · 700 `#3C2052` · 800 `#2E1443` · 900 `#240B36` · 950 `#160620` | 900 = `#240B36` |
| `red` (crimson) | 50 `#FFF1F2` · 100 `#FFDDE1` · 200 `#FFB8C1` · 300 `#FF8798` · 400 `#F04A63` · 500 `#DD1F42` · 600 `#C31432` · 700 `#9E0F29` · 800 `#7A0C20` · 900 `#560817` | 600 = `#C31432` |
| `yellow` (highlight) | 100 `#FFF5C2` · 200 `#FFEB85` · 300 `#FFDD3D` · 400 `#FFD000` · 700 `#7A5C00` | — |
| `green` (success) | 100 `#DDF4E2` · 500 `#2E9E5B` · 700 `#17663A` · 800 `#0F4A29` | — |
| `orange` (warning) | 100 `#FFE8D1` · 500 `#E86A10` · 700 `#9C4300` · 800 `#6E2F00` | — |
| `blue` (info) | 100 `#DDE9FF` · 500 `#2F6BEA` · 700 `#1C47B3` · 800 `#14337F` | — |

Exact values are subject to the developer's review in Storybook (spec Assumptions). A change must
keep every row of "Contrast pairs" passing.

## Semantic color tokens (light theme)

Defined in `src/styles/tokens/themes/_light.scss` on `:root, [data-theme='light']`.

| Token | Value | Used for |
|---|---|---|
| `--color-bg` | paper-50 | page background |
| `--color-surface` | paper-0 | cards, inputs, secondary buttons |
| `--color-surface-sunken` | paper-100 | wells, code blocks |
| `--color-text` | ink-900 | body and heading text |
| `--color-text-muted` | ink-600 | descriptions, secondary text |
| `--color-text-placeholder` | ink-500 | input placeholder |
| `--color-text-inverse` | paper-50 | text on ink surfaces |
| `--color-border` | ink-900 | all brutalist borders |
| `--color-border-subtle` | ink-300 | decorative dividers only (not essential UI) |
| `--color-shadow` | ink-900 | hard shadows |
| `--color-focus` | ink-900 | focus ring |
| `--color-focus-bg` | yellow-300 | link focus background |
| `--color-primary` | red-600 | primary button fill, switch on-track |
| `--color-primary-hover` | red-700 | |
| `--color-primary-active` | red-800 | |
| `--color-on-primary` | paper-0 | text and icons on primary |
| `--color-secondary` | paper-0 | secondary button fill |
| `--color-secondary-hover` | yellow-300 | |
| `--color-on-secondary` | ink-900 | |
| `--color-ghost-hover` | yellow-200 | ghost button and icon-button hover fill |
| `--color-highlight` | yellow-300 | badges, highlights, text selection |
| `--color-on-highlight` | ink-900 | |
| `--color-link` | red-700 | link text (always underlined) |
| `--color-link-hover` | red-800 | |
| `--color-control-checked` | ink-900 | checkbox checked/indeterminate fill |
| `--color-on-control-checked` | paper-0 | checkbox tick |
| `--color-control-thumb` | ink-900 | switch thumb in the off state |
| `--color-danger` | red-700 | danger text, border, invalid input border |
| `--color-danger-surface` | red-50 | danger button hover fill, error banners |
| `--color-danger-surface-hover` | red-100 | |
| `--color-on-danger-surface` | red-800 | |
| `--color-success`, `-surface`, `-on-surface` | green-700, green-100, green-800 | |
| `--color-warning`, `-surface`, `-on-surface` | orange-700, orange-100, orange-800 | |
| `--color-info`, `-surface`, `-on-surface` | blue-700, blue-100, blue-800 | |
| `--color-disabled-surface` | paper-100 | |
| `--color-disabled-border` | ink-400 | |
| `--color-disabled-text` | ink-400 | |

### Contrast pairs (validated 2026-12-17, see research R-07; pairs on surface-sunken, primary-active, the switch thumb, danger on surface and danger-surface-hover, text-inverse and on-control-checked added 2026-12-19)

| Foreground | Background | Ratio | Threshold |
|---|---|---|---|
| text | bg | 16.95 | 4.5 |
| text | surface | 17.85 | 4.5 |
| text-muted | bg / surface | 10.11 / 10.65 | 4.5 |
| text-placeholder | surface | 6.98 | 4.5 |
| text / text-muted | surface-sunken | 15.76 / 9.40 | 4.5 |
| text-inverse | text | 16.95 | 4.5 |
| on-primary | primary / primary-hover / primary-active | 6.06 / 8.22 / 11.05 | 4.5 |
| primary (boundary) | bg | 5.75 | 3.0 |
| surface (switch thumb, on) | primary | 6.06 | 3.0 |
| on-secondary | secondary-hover | 13.32 | 4.5 |
| text | ghost-hover | 14.86 | 4.5 |
| link | bg / surface | 7.81 / 8.22 | 4.5 |
| danger | bg / surface / danger-surface / danger-surface-hover | 7.81 / 8.22 / 7.48 / 6.53 | 4.5 |
| on-danger-surface | danger-surface-hover | 8.78 | 4.5 |
| success / warning / info | own surface | 6.04 / 5.51 / 6.60 | 4.5 |
| success-on-surface / warning-on-surface / info-on-surface | own surface | 8.91 / 8.56 / 9.49 | 4.5 |
| border, focus, control-checked, control-thumb | bg / surface | ≥ 16.95 | 3.0 |
| on-control-checked | control-checked | 17.85 | 3.0 |
| disabled-text | disabled-surface | 3.68 | exempt (kept ≥ 3.0, checked as `ui`) |

Link vs body text is only 2.17:1, so links MUST always carry an underline (FR-021).

## Scale tokens

Defined in `src/styles/tokens/_scales.scss` on `:root`.

| Group | Tokens |
|---|---|
| Space | `--space-1` 0.25rem · `-2` 0.5rem · `-3` 0.75rem · `-4` 1rem · `-5` 1.5rem · `-6` 2rem · `-7` 3rem · `-8` 4rem |
| Font family | `--font-family-sans` 'Space Grotesk', system-ui, sans-serif · `--font-family-mono` 'Space Mono', ui-monospace, monospace |
| Font size | `--font-size-xs` 0.75rem · `-sm` 0.875rem · `-md` 1rem · `-lg` 1.125rem · `-xl` 1.375rem · `-2xl` 1.75rem · `-3xl` 2.25rem |
| Font weight | `--font-weight-regular` 400 · `-medium` 500 · `-bold` 700 (must stay within 300–700) |
| Line height | `--line-height-tight` 1.1 · `-snug` 1.3 · `-normal` 1.5 |
| Letter spacing | `--letter-spacing-tight` -0.01em · `-normal` 0 |
| Border | `--border-width` 0.125rem |
| Shadow | `--shadow-offset` 0.25rem · `--shadow-offset-sm` 0.125rem (hover moves half the offset; `--shadow-lift` was removed at Checkpoint B) |
| Radius | `--radius-none` 0 · `--radius-sm` 0.25rem |
| Focus | `--focus-width` 0.1875rem · `--focus-offset` 0.125rem |
| Z-index | `--z-base` 0 · `--z-raised` 1 · `--z-sticky` 100 · `--z-overlay` 1000 · `--z-popover` 1100 · `--z-toast` 1200 · `--z-tooltip` 1300 |
| Motion | `--duration-fast` 100ms · `--duration-normal` 160ms · `--duration-slow` 240ms (all `0ms` under reduced motion) · `--easing-standard` cubic-bezier(0.2, 0, 0, 1) · `--easing-exit` cubic-bezier(0.4, 0, 1, 1) |
| Control size | `--control-height-sm` 2rem · `-md` 2.5rem · `-lg` 3rem · `--checkbox-size` 1.5rem (24px at the default size, the WCAG 2.2 AA target minimum) · `--switch-width` 2.75rem · `--switch-height` 1.5rem |
| Icon | `--icon-size-sm` 1rem · `-md` 1.25rem · `-lg` 1.5rem · `--icon-stroke` 2.5 |
| Logo | `--logo-size-sm` 1.5rem · `-md` 2.5rem · `-lg` 4rem (height) |

Build-time only (SCSS map in `src/styles/_breakpoints.scss`): `sm 40rem`, `md 48rem`, `lg 64rem`,
`xl 80rem`.

---

## Theme

| Field | Value |
|---|---|
| name | `light` (the only theme in this feature) |
| selector | `:root, [data-theme='light']` |
| sets | every `--color-*` semantic token above |
| applied by | `<html data-theme="light">` in `index.html` and in the Storybook preview decorator |

**Rule**: A future theme (`[data-theme='dark']`) is valid when it sets the same set of
`--color-*` names and passes the contrast table.

## Mixin (style building block)

Defined in `src/styles/mixins/`, exported through `src/styles/_mixins.scss`. Signatures are in
[contracts/styles.md](./contracts/styles.md).

| Mixin | Purpose |
|---|---|
| `brutal-shadow($offset: md, $half: false, $inset: null)` | composes every hard shadow (optionally halved for the hover half-press, optionally with a danger inset); components never write `box-shadow` directly |
| `brutal-surface($offset: md, $radius: sm)` | border + radius + surface background + hard shadow via `brutal-shadow` (all from rem tokens) |
| `brutal-interactive($offset: md)` | hover half-press, active press-into-shadow, shadow off on focus, fixed hit area, disabled flattening, transitions |
| `focus-ring($offset, $width)` | `:focus-visible` outline using focus tokens; text fields use the thinner `--border-width` |
| `visually-hidden` | accessible hidden text |
| `up($breakpoint)` | mobile-first media query |
| `reduced-motion` | wraps rules for `prefers-reduced-motion: reduce` |

## Component

| Field | Description |
|---|---|
| name | Button, ButtonLink, IconButton, Link, Field (+ TextField, Input), Checkbox, Switch, Card, Logo |
| folder | `src/components/ui/<Name>/` with `<Name>.tsx`, `<Name>.module.scss`, `<Name>.stories.tsx`, `<Name>.test.tsx`, `index.ts`. Exceptions: IconButton and ButtonLink live in `Button/` with their own `.tsx`, `.stories.tsx` and `.test.tsx`, share `Button.module.scss` and are exported from `Button/index.ts`; `Field/` also holds `TextField.tsx` and `Input.tsx`, covered by `Field.module.scss`, `Field.stories.tsx` and `Field.test.tsx`. Shared prop types (`Size`, `ButtonVariant`) live in `src/components/ui/types.ts` |
| baseline | Base UI CSS file in `research/base-ui-baseline/` it started from, or "semantic HTML" |
| variants / states | as listed in [contracts/components.md](./contracts/components.md) |
| review status | `pending` → `changes-requested` → `approved` |

**Review status transitions** (FR-028, SC-007): every component starts `pending`. The developer
reviews it in Storybook (asked with `AskUserQuestion`) and the result becomes `approved` or
`changes-requested`. After `changes-requested`, fixes return it to `pending`. The status is
recorded in `specs/001-design-system-foundation/review.md`, and no feature page may import a
component that is not `approved`.

## Foundation page

| Page | Source tokens | Block |
|---|---|---|
| Introduction | — | prose: principles, two-tier tokens, how to use mixins |
| Colors | `--palette-*`, `--color-*` | `ColorPalette`, `SemanticColors` (with contrast ratio and pass/fail) |
| Typography | `--font-*`, `--line-height-*`, `--letter-spacing-*` | `TypeScale` (sample includes "Příliš žluťoučký kůň úpěl ďábelské ódy") |
| Spacing | `--space-*` | `SpacingScale` |
| Borders & Shadows | `--border-width`, `--shadow-*`, `--focus-*` | `BorderShadow` (rest / hover / pressed / focus demos) |
| Radii | `--radius-*` | `RadiusScale` |
| Motion | `--duration-*`, `--easing-*` | `MotionScale` (notes reduced-motion behaviour) |
| Logo | `--logo-size-*` | `LogoUsage` (on bg, on primary, on ink; min size; clear space = ¼ of height) |

**Rule**: Blocks read names and values from the live style sheets at render time (FR-014) and
contain no token values in source.
