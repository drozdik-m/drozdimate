# Contract: styles (tokens, global entry, mixins)

Consumers: every `*.module.scss` in `src/frontend/src`, the Storybook preview, and `main.tsx`.

## Global entry

`src/frontend/src/styles/index.scss` is imported exactly once by `src/main.tsx` and once by
`.storybook/preview.ts`. It contains, in order:

1. `fonts` (`@font-face` for Space Grotesk variable 300–700 and Space Mono 400/700 normal/italic)
2. `tokens/palette`, `tokens/scales`, `tokens/themes/light`
3. `reset` (box-sizing, margin reset, media defaults, form-control font inheritance)
4. `base` (body font, color, background, `::selection`, `svg.lucide` stroke width, default
   `:focus-visible` = `focus-ring`)
5. `typography` (h1–h6, p, code/kbd/pre with mono)

Nothing else is global (FR-008).

## Module usage

```scss
// Component.module.scss
@use 'mixins' as *;   // resolved through Vite scss loadPaths: ['src/styles']

.Root {
  @include brutal-surface;
  @include brutal-interactive;
  @include focus-ring;
  padding-inline: var(--space-4);
}
```

## Mixins

| Signature | Emits |
|---|---|
| `brutal-shadow($offset: md, $half: false, $inset: null)` | the only place a `box-shadow` is composed. `$offset: sm`/`md` → `var(--shadow-offset[-sm]) var(--shadow-offset[-sm]) 0 0 var(--color-shadow)`; `$half: true` halves both offsets (via `calc`), the hover half-press; `$offset: none` → no hard shadow; `$inset: danger` prepends `inset 0 0 0 var(--border-width) var(--color-danger)`. `none` without inset emits `box-shadow: none` |
| `brutal-surface($offset: md, $radius: sm)` | `border: var(--border-width) solid var(--color-border)`, `border-radius: var(--radius-#{$radius})`, `background-color: var(--color-surface)`, `@include brutal-shadow($offset)` |
| `brutal-interactive($offset: md)` | `position: relative`; transitions for `transform`, `box-shadow`, `background-color`, `border-color` and `color` (`--duration-fast`, `--easing-standard`); a transparent `::before` hit area over the resting box plus its shadow that counter-translates, so it stays put on the page; `@media (hover: hover)` `&:hover:not([data-disabled], :disabled)` half-press: translate by half the offset, shadow `brutal-shadow($offset, $half: true)`; `&:active:not(...)` translate by the offset with shadow 0; `&:focus-visible:not(...)` shadow 0, so it does not collide with the focus ring; `&[data-disabled], &:disabled` no transform, no shadow, disabled colors, `cursor: not-allowed` |
| `focus-ring($offset: var(--focus-offset), $width: var(--focus-width))` | `&:focus-visible { outline: $width solid var(--color-focus); outline-offset: $offset; }`. Text fields pass `$width: var(--border-width)` |
| `visually-hidden` | the standard clip pattern (`clip-path: inset(50%)`, `inline-size`/`block-size: 0.0625rem`, `overflow: hidden`, `white-space: nowrap`) |
| `up($breakpoint)` | `@media (width >= map.get($breakpoints, $breakpoint)) { @content; }`; an unknown name is a Sass `@error` |
| `reduced-motion` | `@media (prefers-reduced-motion: reduce) { @content; }` |

`brutal-interactive` builds its hover and active shadows with `brutal-shadow` too.

`$offset` accepts `sm` or `md` only (plus `none` for `brutal-shadow`), `$radius` accepts `none` or
`sm`, and `$inset` accepts `null` or `danger`. Any other value is a Sass `@error` at build time.

Component modules never write `box-shadow` themselves; they include `brutal-shadow` for any state
the other mixins do not cover (input hover, invalid field, interactive card via `:has()`). This
keeps the R-14 Stylelint rule for components (`box-shadow`: only `var(…)`, `inherit` or `none`)
as approved.

## Token availability

All tokens in [../data-model.md](../data-model.md) are available on `:root` after the global entry
loads. Components may use `--color-*` and scale tokens. `--palette-*` is reserved for the theme
files and the Colors foundation page (enforced by Stylelint, using
`declaration-property-value-disallowed-list` with a `/var\(--palette-/` pattern for
`src/components/**`).

## Storybook preview contract

- `preview.ts` imports `../src/styles/index.scss`.
- Global decorator: sets `document.documentElement.dataset.theme = 'light'` and wraps stories in a
  padded container on `--color-bg`.
- `parameters.a11y.test = 'error'`; `parameters.layout = 'padded'`.
- `manager.ts`: the brand theme from research R-10.
