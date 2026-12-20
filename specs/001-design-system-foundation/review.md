# Review log: Design System Foundation

**Feature**: [spec.md](./spec.md) | **Data model**: [data-model.md](./data-model.md#component)

The developer reviews the foundations and every component in Storybook (constitution V, FR-028,
SC-007). The agent asks with `AskUserQuestion` and records each answer here.

**Rule**: no feature page may import a component whose status is not `approved`.

Status transitions (`data-model.md` Component.review status): every component starts `pending`.
A review sets it to `approved` or `changes-requested`. Fixing a `changes-requested` component sets
it back to `pending` for the next review.

## Foundations (Checkpoint A)

Palette, typography and the brutal surface on the Foundations pages.

| Status | Date | Notes |
|--------|------|-------|
| approved | 2026-12-19 | Approved as built: palette, Space Grotesk/Space Mono type scale, 0.125rem ink border with 0.25rem hard shadow. No token changes. |

## Components (Checkpoint B)

| Component | Baseline | Status | Date | Notes |
|-----------|----------|--------|------|-------|
| Button | `research/base-ui-baseline/button.module.css` | approved | 2026-12-19 | Round 1: changes-requested. (1) A strip around the button showed no pointer cursor and a press there did not go all the way down. (2) The hover shadow (4px grown to 6px) was too big. Fixed: `brutal-interactive` adds a hit area over the resting box plus shadow that stays put; the developer picked the half-press hover (move halfway into the shadow) for every lifting element, and `--shadow-lift` was removed. Round 2: approved, with one addition the developer asked for: every lifting element (Button, IconButton, ButtonLink, Checkbox, Switch, interactive Card) fades its hard shadow out on keyboard focus, so the shadow and the focus ring never overlap. Applied in `brutal-interactive` and `Card.module.scss`. |
| IconButton | `research/base-ui-baseline/button.module.css` (shares `Button.module.scss`) | approved | 2026-12-19 | Round 1: approved as built. The later half-press hover and hit area apply to it too and are confirmed with Button. |
| ButtonLink | `research/base-ui-baseline/button.module.css` (shares `Button.module.scss`) | approved | 2026-12-19 | Round 1: approved as built. The later half-press hover and hit area apply to it too and are confirmed with Button. |
| Link | semantic HTML | approved | 2026-12-19 | Round 1: changes-requested: round the yellow press highlight. Fixed: `:active` gets `--radius-sm` with `box-decoration-break: clone`, so each line of a wrapped link is rounded. Round 2: approved. |
| Field/TextField/Input | `research/base-ui-baseline/field.module.css`, `input.module.css` | approved | 2026-12-19 | Round 1: changes-requested: the focus ring and the hard shadow clash. Fixed: on `:focus-visible` the shadow fades out (invalid keeps its inner danger ring). Round 2: approved with a thinner focus ring. Applied: `focus-ring` takes a `$width` parameter, and fields use `--border-width` (0.125rem) instead of `--focus-width` (0.1875rem). |
| Checkbox | `research/base-ui-baseline/checkbox.module.css` | approved | 2026-12-19 | Round 1: changes-requested: the error message sits too close to the row. Fixed: description and error get `margin-block-start: var(--space-1)`. Also aligned the label text to the visual middle of the box (moved down by half the shadow offset), as asked for Switch, since the geometry is the same. Round 2: changes-requested: more space between the box and the label. Fixed: gap `--space-2` to `--space-3`, the same as Switch. Round 3: approved. |
| Switch | `research/base-ui-baseline/switch.module.css` | approved | 2026-12-19 | Round 1: changes-requested: more space between the track and the label, and the label sat a little too high. Fixed: gap `--space-2` to `--space-3`; the text moves down by half `--shadow-offset-sm`, because the shadow lowers the visual center of the track by that much; the description gets the same margin as Checkbox. Round 2: approved. |
| Card | semantic HTML | approved | 2026-12-19 | Round 1: changes-requested: better responsiveness, smaller padding on small screens. Fixed: padding `--space-4` below the `sm` breakpoint, `--space-5` from `sm` up. Round 2: approved. |
| Logo | semantic HTML | approved | 2026-12-19 | Round 1: changes-requested: Neo-Brutalist style and a playing card with a question mark in the beak. Drafted: highlight-filled body, ink line art, hard `drop-shadow` in `currentColor`, a bordered surface card with a primary `?` held at the beak tip; viewBox 458 × 319. The favicon keeps the plain bird. Round 2: the developer reverted the draft and approved the original single-color bird in `currentColor`, unchanged since Checkpoint A. |
