# Base UI baseline CSS

Verbatim CSS Modules demos from the Base UI documentation, fetched 2026-12-17 for
`@base-ui/react` 1.9.0. Per the developer's instruction, every Base UI-backed component starts
from this CSS and is then converted to tokens and Neo-Brutalist mixins (see `../../research.md`, R-05).

| File | Source |
|------|--------|
| `button.module.css`, `button.demo.tsx` | https://base-ui.com/react/components/button.md (CSS Modules demo) |
| `button-loading.demo.tsx` | same page, "Loading states" demo (CSS is identical to `button.module.css`) |
| `checkbox.module.css`, `checkbox.demo.tsx` | https://base-ui.com/react/components/checkbox.md |
| `field.module.css`, `field.demo.tsx` | https://base-ui.com/react/components/field.md |
| `input.module.css`, `input.demo.tsx` | https://base-ui.com/react/components/input.md |
| `switch.module.css`, `switch.demo.tsx` | https://base-ui.com/react/components/switch.md |

License: Base UI is MIT licensed (Copyright (c) 2019 Material-UI SAS).

These files are reference material. They are not compiled, linted or imported by the frontend.

## Conversion rules (summary)

1. Keep the selector structure, the `data-*` state selectors and the native CSS nesting.
2. Drop every `@media (prefers-color-scheme: dark)` block; themes switch through `[data-theme]`.
3. Replace each raw value (oklch colors, rem/px sizes, `150ms ease`) with a token. Every `px` becomes a
   rem token: the baseline uses px, the project never does (constitution 1.3.0, Units).
4. Replace border, shadow and focus declarations with the `brutal-*` and `focus-ring` mixins.
5. Keep `@media (any-pointer: coarse)` font-size bumps on inputs (1rem prevents iOS zoom on focus).
6. Keep `@media (hover: hover)` around hover styles.
