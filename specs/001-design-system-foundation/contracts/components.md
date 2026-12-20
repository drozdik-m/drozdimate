# Contract: `components/ui` primitives

Public API of each primitive, exported from `src/frontend/src/components/ui/<Name>/index.ts`. Props
are TypeScript signatures (strict mode, no `any`). Base UI props not listed here are passed through
unchanged (for example `onClick`, `type`, `name`, `form`).

Shared types, exported from `src/frontend/src/components/ui/types.ts` (used by Logo, Button, Field
and later components):

```ts
type Size = 'sm' | 'md' | 'lg';
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
```

---

## Button

```ts
import type { Button as BaseButton } from '@base-ui/react/button';

interface ButtonProps extends Omit<BaseButton.Props, 'className' | 'render' | 'nativeButton'> {
  variant?: ButtonVariant;          // default 'primary'
  size?: Size;                      // default 'md'
  loading?: boolean;                // default false
  fullWidth?: boolean;              // default false
  iconStart?: React.ReactElement;   // lucide icon, rendered aria-hidden
  iconEnd?: React.ReactElement;
  className?: string;               // layout only (margin, grid placement)
  children: React.ReactNode;
}
```

| Variant | Rest | Hover (`hover: hover`) | Active | Notes |
|---|---|---|---|---|
| primary | primary fill, on-primary text, border, shadow | primary-hover, lift | primary-active, pressed | |
| secondary | surface fill, text, border, shadow | secondary-hover (yellow), lift | pressed | |
| ghost | transparent, transparent border, no shadow | ghost-hover fill, border color and hard shadow appear, lift | ghost-hover fill, pressed into the shadow | toolbars, low emphasis; the transparent border keeps the size stable |
| danger | surface fill, danger text + border, `CircleAlert` icon, shadow | danger-surface fill, lift | danger-surface-hover, pressed | outlined; never a filled red |

States: `data-disabled` (no shadow, disabled colors), `:focus-visible` (focus ring), loading.

**Loading behaviour** (Base UI "Loading states"): `disabled` + `focusableWhenDisabled`,
`aria-busy="true"`, the label in a `<span id>` referenced by `aria-labelledby`, and a `LoaderCircle`
spinner replacing `iconStart`. Under reduced motion the spinner
does not rotate (the `reduced-motion` mixin sets `animation: none`). Clicks are ignored while loading.

**Test obligations**: renders a `button` by role and name. Each variant has a distinct class. A
disabled button does not call `onClick`. A loading button keeps focus, ignores clicks and exposes
`aria-busy`. Enter and Space activate it. `type` defaults to `button`.

## ButtonLink

```ts
interface ButtonLinkProps extends Omit<React.ComponentPropsWithRef<'a'>, 'className'> {
  variant?: Exclude<ButtonVariant, 'danger'>;   // default 'primary'
  size?: Size;
  fullWidth?: boolean;
  iconStart?: React.ReactElement;
  iconEnd?: React.ReactElement;
  external?: boolean;     // target=_blank, rel=noopener noreferrer, ArrowUpRight icon, hidden "(opens in a new tab)"
  render?: React.ReactElement;  // e.g. a router link; must render an <a>
  className?: string;
  href: string;
  children: React.ReactNode;
}
```

Renders an `<a>` (role `link`) with the Button visual styles (shared `Button.module.scss`). It has
no disabled state, because a link that cannot be followed should not be rendered.

## IconButton

```ts
interface IconButtonProps extends Omit<ButtonProps, 'children' | 'iconStart' | 'iconEnd' | 'fullWidth'> {
  label: string;               // required; becomes aria-label
  icon: React.ReactElement;    // rendered aria-hidden
}
```

Square: width equals `--control-height-<size>`. `variant` defaults to `secondary`. Tooltip is out of
scope (spec FR-020).

- danger: outlined danger colors only. No `CircleAlert` is added, because the square holds one
  icon and the required `label` carries the meaning for assistive technology.
- loading: the `LoaderCircle` spinner replaces `icon`. The accessible name stays `aria-label`
  (no `aria-labelledby` span), and `aria-busy="true"`, `disabled` and `focusableWhenDisabled` apply
  as in Button.

**Test obligations**: the accessible name equals `label`, and omitting `label` is a type error.
A danger IconButton renders only its own icon. A loading IconButton keeps its name, exposes
`aria-busy` and ignores clicks.

## Link

```ts
interface LinkProps extends Omit<React.ComponentPropsWithRef<'a'>, 'className'> {
  variant?: 'inline' | 'standalone';   // default 'inline'
  external?: boolean;                  // as ButtonLink
  render?: useRender.RenderProp;       // Base UI useRender; a router link later
  className?: string;
  href: string;
  children: React.ReactNode;
}
```

- inline: inherits font size; `--color-link`; underline always present (thickness `--border-width`
  on hover).
- standalone: `--font-weight-bold`, `--font-size-md`, underline + optional trailing icon.
- hover (`hover: hover`): `--color-link-hover`, underline thickness `--border-width`.
- active: `--color-on-highlight` text on `--color-highlight` background, no focus ring. It shares
  the yellow of focus, but the missing ring keeps the two states apart. A text link has no border
  or shadow to press into, so this replaces "pressed into its shadow" (plan.md Complexity
  Tracking).
- focus-visible: focus ring + `--color-focus-bg` background with `--color-text`.
- visited: same color as unvisited (visited-neutral, spec FR-021).
- disabled: not applicable. A link that cannot be followed is not rendered (as for ButtonLink).

## Field (compound) and TextField

```ts
// Thin styled wrappers; each forwards all Base UI props.
Field.Root        // Field.Root.Props            → <div>, data-invalid/disabled/focused/filled
Field.Label       // Field.Label.Props & { required?: boolean }  → <label>, aria-hidden "*" when required
Field.Control     // Field.Control.Props & { size?: Size }      → <input>, brutal-surface sm offset
Field.Description // Field.Description.Props    → muted text
Field.Error       // Field.Error.Props           → CircleAlert icon + danger text

interface TextFieldProps extends Omit<Field.Control.Props, 'className' | 'size'> {
  label: string;
  description?: React.ReactNode;
  error?: string;            // when set: Field.Root invalid + Field.Error match shows it
  required?: boolean;
  disabled?: boolean;
  size?: Size;
  className?: string;        // applied to Field.Root
}

// Standalone styled input for use outside a Field (e.g. search box with aria-label)
Input  // Input.Props & { size?: Size }
```

Invalid state: control border `--color-danger` plus thicker inset
(`@include brutal-shadow(sm, $inset: danger)`, which keeps the hard shadow). The error message has
an icon and text, so color is not the only signal.

Control hover (`hover: hover`, not disabled, not focused): the hard shadow grows from
`--shadow-offset-sm` to `--shadow-offset` (`@include brutal-shadow(md)`, or
`brutal-shadow(md, $inset: danger)` when invalid) and the control does not move. Active: no separate
style; a press focuses the control and the focus ring is the pressed feedback. Browsers match
`:focus-visible` on text inputs after a mouse click too, so the ring always appears. This is a
documented exception to "pressed into its shadow" (plan.md Complexity Tracking): moving a text
field under the user's pointer while they start typing is disorienting.

**Test obligations**: the label click focuses the control. `getByRole('textbox', { name })`
works. The description is in `aria-describedby`. An invalid field shows the error text, and the
control is `aria-invalid="true"` and references the error. A disabled field is not editable. A
required field has `required`.

## Checkbox

```ts
interface CheckboxProps extends Omit<Checkbox.Root.Props, 'className'> {
  children: React.ReactNode;   // label text; rendered in Field.Label wrapping the root
  description?: React.ReactNode;
  error?: string;
  className?: string;          // on Field.Root
}
```

Composition: `Field.Root` > `Field.Label` (row) > `Checkbox.Root` + text, then optional
`Field.Description` / `Field.Error`. Box `--checkbox-size`, `brutal-surface(sm, none)` and
`brutal-interactive(sm)`: hover over the box half-presses it, active presses it into its `sm` shadow.
Hovering the label text does not lift the box. Checked or indeterminate:
`--color-control-checked` fill with a `Check` or `Minus` icon.

**Test obligations**: a click on the box or the label toggles it, and so does Space. `checked`,
`indeterminate` (`aria-checked="mixed"`) and `disabled` are exposed. The error is associated.

## Switch

```ts
interface SwitchProps extends Omit<Switch.Root.Props, 'className'> {
  children: React.ReactNode;   // label text
  description?: React.ReactNode;
  className?: string;
}
```

Track `--switch-width × --switch-height`, `brutal-surface(sm)` and `brutal-interactive(sm)`
(hover over the track half-presses it, active presses it into its `sm` shadow; hovering the label text
does not). Thumb is square, `--color-control-thumb` fill, with a
border (stays visible in forced colors). On: track `--color-primary`, thumb moves to the end
(`translate`) and gets the `--color-surface` fill. Position and fill both change, not just color.

**Test obligations**: role `switch` with name. Click, label click and Space toggle it.
`aria-checked` reflects state. Disabled ignores input.

## Card (compound)

```ts
Card.Root    // { interactive?: boolean; render?: useRender.RenderProp; className?: string; children }  → <div> (render <article> etc.)
Card.Header  // <div>
Card.Title   // { level?: 2 | 3 | 4 }  → <h2|h3|h4>, default 3
Card.Body    // <div>
Card.Footer  // <div>
Card.Link    // LinkProps without variant; stretched: ::after covers Card.Root when Root is interactive
```

Static card: `brutal-surface(md)`, padding `--space-4` below the `sm` breakpoint and `--space-5`
from `sm` up. Interactive card: `Card.Root interactive`
with exactly one `Card.Link` (usually inside `Card.Title`). The root gets the hover half-press and
active press through `:has(a:hover)` / `:has(a:active)` (translate plus `brutal-shadow(md, $half: true)`
and `brutal-shadow(none)`), and the focus ring, with the shadow off, through
`:has(a:focus-visible)`. Other interactive elements inside an interactive card get
`position: relative; z-index: var(--z-raised)` so they stay clickable.

**Test obligations**: an interactive card exposes exactly one link, whose name is the title. The
card is reachable with one Tab stop.

## Logo

```ts
interface LogoProps extends Omit<React.SVGProps<SVGSVGElement>, 'children'> {
  title?: string;              // present: role="img" + <title>; absent: aria-hidden="true"
  size?: Size;                 // height = --logo-size-<size>; width from aspect ratio 364/319
}
```

Fill is `currentColor`.

**Test obligations**: with `title`, `getByRole('img', { name: title })` works. Without it, the logo
is hidden from the accessibility tree.

---

## Interaction states (constitution, Visual rules)

Every interactive element has distinct hover, active, focus-visible and disabled styles. Hover
rules sit inside `@media (hover: hover)` and skip disabled elements.

| Component | Hover | Active | Focus-visible | Disabled |
|---|---|---|---|---|
| Button, IconButton | half-press (`brutal-interactive`) | pressed into shadow | focus ring, shadow off | flat, disabled colors |
| ButtonLink | half-press | pressed into shadow | focus ring, shadow off | n/a (not rendered) |
| Link | `--color-link-hover`, thicker underline | rounded highlight background, no ring (documented exception: no shadow to press into) | ring + `--color-focus-bg` | n/a (not rendered) |
| Text input | shadow `sm` → `md`, no movement | none; focus ring is the press feedback (documented exception) | thinner focus ring, shadow off | disabled colors |
| Checkbox box | half-press (`brutal-interactive(sm)`) | pressed into `sm` shadow | focus ring, shadow off | flat, disabled colors |
| Switch track | half-press (`brutal-interactive(sm)`) | pressed into `sm` shadow | focus ring, shadow off | flat, disabled colors |
| Card (interactive) | half-press via `:has(a:hover)` | pressed via `:has(a:active)` | ring via `:has(a:focus-visible)`, shadow off | n/a |

## Story coverage (FR-026)

Every component file `<Name>.stories.tsx` has `tags: ['autodocs']` and at least:

| Component | Stories |
|---|---|
| Button | Primary, Secondary, Ghost, Danger, Sizes, WithIcons, FullWidth, Disabled, Loading, LongLabel, AllStates (rest, disabled and loading side by side; hover and active are checked interactively) |
| ButtonLink | Default (keyboard `play`), Variants, External, LongLabel |
| IconButton | Default (keyboard `play`), Variants, Sizes, Disabled, Loading |
| Link | Inline (in paragraph, keyboard `play`), Standalone, External, LongText |
| Field / TextField | Default, WithDescription, Required, Invalid, Disabled, Sizes, LongLabelAndError, Composed (compound parts) |
| Checkbox | Unchecked, Checked, Indeterminate, Disabled, Invalid, WithDescription, LongLabel |
| Switch | Off, On, Disabled, WithDescription, LongLabel |
| Card | Static, WithHeaderFooter, Interactive (keyboard `play`: one Tab stop), InteractiveWithSecondaryAction (keyboard `play`: Tab order), LongContent |
| Logo | Sizes, OnSurfaces, Decorative vs Labelled |

The story's `play` function covers the keyboard interaction story where relevant. All stories pass
the a11y test in the `storybook` Vitest project.
