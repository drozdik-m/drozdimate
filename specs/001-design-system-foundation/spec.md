# Feature Specification: Design System Foundation

**Feature Branch**: `001-design-system-foundation`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Design system foundation: tokens, light theme, Neo-Brutalist mixins, Storybook with foundation pages, and the first primitive components (Button, IconButton, Link, Field, Checkbox, Switch, Card, Field) - make some sort of pallete from my brand colors C31432 and 240B36 (red and blackish) - they dont and may shouldt be exact, just use them as base for brutalis color palette. [Bird.svg, now `assets/bird.svg`] is my logo. Always take the initial css from the base-ui docs, it super solid baseline. Ask if you need to copypaste something, I got you bro"

## Clarifications

### Session 2026-12-17

- Q: "Field" is listed twice. Which second control is meant? → A: A typo. Field ships with a
  single-line text input only.
- Q: How broad should the palette be? → A: Brand plus one highlight: crimson, plum ink, warm
  neutrals, one complementary highlight hue, and status colors.
- Q: Which typeface direction? → A: Space Grotesk for text plus a monospace face for code, both
  with a verified open license.
- Q: Which font files and logo file are used? → A: The developer supplied Space Grotesk and Space
  Mono font files and the Bird logo. They are committed under `assets/` in this feature folder (see
  Provided Assets), so the spec does not depend on files outside the repository.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are the developer building Drozdimate (who reviews and approves
the visual language) and, indirectly, every end user of the application, who will see these
foundations on every screen.

### User Story 1 - Brand palette, tokens and light theme (Priority: P1)

The developer gets one named, documented set of design values for the whole application: a color
palette derived from the brand colors (crimson `#C31432` and near-black plum `#240B36`), a type
scale, a spacing scale, one border width, one hard-shadow pattern, radii, layering order and motion
durations. Each value exists twice: as a raw palette value and as a semantic role (surface, text,
primary, border, danger, ...). A light theme maps the roles to palette values. Feature work styles
anything by naming a role, never by writing a raw color or size.

**Why this priority**: Every component and every future screen depends on these values. Without
them nothing else in this feature can be built or reviewed consistently.

**Independent Test**: Apply the light theme to a blank page that uses only semantic roles for its
background, text, border and shadow. The page shows the brand look, and changing one semantic role
changes every place that uses it.

**Acceptance Scenarios**:

1. **Given** the light theme is active, **When** a page uses the surface, text, border and primary
   roles, **Then** it renders in the brand palette with thick solid borders and a hard offset
   shadow without blur.
2. **Given** a semantic role is reassigned to a different palette value under a theme, **When** the
   page re-renders, **Then** every element using that role changes and no element keeps the old
   value.
3. **Given** the palette, **When** each text/background and essential UI/background pairing used by
   the light theme is measured, **Then** each meets WCAG 2.2 AA contrast.
4. **Given** the brand colors, **When** the palette is reviewed, **Then** it contains a red family
   and a dark plum family recognisably derived from them (not necessarily the exact hex values),
   plus neutrals and status colors (success, warning, danger, info).

---

### User Story 2 - Component workshop with foundation pages (Priority: P2)

The developer opens the component workshop and browses foundation pages that show the design system
as it really renders: the color palette with names and contrast notes, semantic roles of the light
theme, the type scale with sample text (including Czech diacritics), the spacing scale, borders and
shadows, radii, motion, and the logo. The workshop itself carries the Drozdimate logo and brand
colors. Every story runs automated accessibility checks.

**Why this priority**: The developer approves the visual direction here before any feature screen
exists (Constitution Principle V). It also becomes the reference for all later component work.

**Independent Test**: Start the workshop, open each foundation page and confirm that every token
group is shown with its name and live rendering, and that the accessibility panel reports no
violations.

**Acceptance Scenarios**:

1. **Given** the workshop is running, **When** the developer opens the Colors page, **Then** each
   palette value and each semantic role is shown as a swatch with its token name and value.
2. **Given** the Typography page, **When** it renders, **Then** every size and weight in the type
   scale is shown with sample text that includes Czech diacritics (ěščřžýáíéůú).
3. **Given** a token value changes, **When** the workshop reloads, **Then** the foundation pages
   show the new value without editing the page itself.
4. **Given** the workshop, **When** the developer looks at its chrome, **Then** it shows the
   Drozdimate logo and brand colors.

---

### User Story 3 - First primitive components (Priority: P3)

The developer can use a first set of accessible, brand-styled primitives: Button, ButtonLink
(Button styling on a link), IconButton, Link, Field (label, control, description, error),
Checkbox, Switch, Card and Logo. Each has stories for
its variants and states, interaction tests, and a review checkpoint where the developer approves
it before feature pages use it.

**Why this priority**: These primitives unlock the first feature screens and forms. They depend on
stories 1 and 2.

**Independent Test**: Open each component in the workshop, operate it with mouse and keyboard
alone, check every state story, and run its interaction tests.

**Acceptance Scenarios**:

1. **Given** a Button, **When** it is hovered, pressed, focused by keyboard, disabled or loading,
   **Then** each state is visually distinct; pressing moves it into its shadow; a loading button
   cannot be activated again and announces its busy state.
2. **Given** an IconButton, **When** it is rendered, **Then** it requires an accessible label and
   that label is announced to assistive technology.
3. **Given** a Link, **When** it points to another site, **Then** it is visually distinguishable
   from body text by more than color alone and indicates that it leaves the site.
4. **Given** a Field with an error, **When** it renders, **Then** the label, the control, the
   description and the error message are programmatically associated and the error is shown with
   text and an icon or border change, not by color alone.
5. **Given** a Checkbox and a Switch, **When** they are toggled by click, by the Space key, and
   via their label, **Then** they change state, show checked, unchecked, disabled and focus states,
   and the Checkbox also shows an indeterminate state.
6. **Given** a Card, **When** it contains content, **Then** it renders as a flat surface with the
   standard border and hard shadow; an interactive card variant has hover, press and focus states.
7. **Given** all components are built, **When** the developer is asked to review them, **Then**
   feature work does not use them until the developer approves.

---

### Edge Cases

- The logo artwork is white on transparent. It must stay visible on light surfaces, so it takes its
  color from the surrounding text color or a chosen semantic role instead of being fixed to white.
- A user prefers reduced motion: press and hover transitions become instant, with no movement
  animation.
- A user zooms to 200% or uses a narrow phone screen: components reflow without horizontal page
  overflow and touch targets stay at least 24×24 CSS pixels (WCAG 2.2 AA target size).
- Forced-colors / high-contrast mode: borders and focus indicators stay visible because they do not
  rely on shadow or background alone.
- Long labels and error messages wrap instead of overflowing or truncating silently.
- A Button rendered as a link (navigation) keeps link semantics while looking like a button.
- Text with Czech diacritics renders in the chosen typefaces without fallback-glyph mismatches.
- Disabled controls remain legible (disabled styling is not achieved only by lowering contrast
  below readability), and disabled state is announced.

## Requirements *(mandatory)*

### Functional Requirements

**Palette and tokens**

- **FR-001**: The design system MUST define a palette with a red family derived from `#C31432`, a
  dark plum/ink family derived from `#240B36`, a neutral family, and status families (success,
  warning, danger, info), each with enough steps for surfaces, borders, text and hover/press
  states. It MUST also include exactly one complementary highlight family (for example a warm
  yellow) used for highlights, badges and emphasis, never as the only carrier of meaning.
- **FR-002**: Ink (dark plum) MUST be the color of borders and hard shadows, so the brutalist
  outlines carry the brand instead of pure black.
- **FR-003**: The design system MUST define two tiers of tokens: palette tokens (raw values) and
  semantic tokens (roles such as bg, surface, surface-sunken, text, text-muted, primary,
  on-primary, border, focus, danger, success, warning, info; the full list is in data-model.md).
  Components MUST use semantic tokens only.
- **FR-004**: The design system MUST define fixed scales: spacing (8 steps), font size (xs to 3xl),
  font weights, line heights, one border width, one hard-shadow offset pattern (with a pressed and
  a raised variant), radii (none and small at most), z-index layers and motion durations/easings.
- **FR-005**: The design system MUST ship one light theme that assigns every semantic token, and it
  MUST be structured so a later theme overrides semantic tokens only.
- **FR-006**: All text and essential UI color pairings in the light theme MUST meet WCAG 2.2 AA
  contrast (4.5:1 for body text, 3:1 for large text, UI component boundaries and focus indicators).
- **FR-007**: Typography MUST use Space Grotesk (variable, weights 300–700) for headings and body
  and Space Mono (Regular, Bold, Italic, Bold Italic) for code. It MUST use the font files listed
  under Provided Assets, served by the application itself rather than a third-party font host, and keep
  each font's OFL license file next to it. The font-weight tokens MUST stay within 300–700.

**Global styles and mixins**

- **FR-008**: The design system MUST provide a global baseline: reset, token definitions, base
  typography, focus-visible defaults, and the element-level defaults listed in
  contracts/styles.md "Global entry" (text selection colors, icon stroke width); nothing else is
  global.
- **FR-009**: The design system MUST provide reusable Neo-Brutalist style building blocks at least
  for: brutal surface (border + hard shadow), brutal interactive (hover lift, press into shadow,
  disabled), focus ring, and visually-hidden text; components compose these instead of repeating
  border and shadow rules.
- **FR-010**: Breakpoints MUST be defined once (mobile-first) with a reusable way to apply them.
- **FR-011**: Every motion MUST be disabled or reduced when the user prefers reduced motion.

**Component workshop**

- **FR-012**: The project MUST include a component workshop (Storybook) that renders stories with
  the light theme, the global baseline and the brand fonts loaded exactly as in the application.
- **FR-013**: The workshop MUST contain foundation pages: Introduction (principles and how to use
  tokens), Colors (palette and semantic roles with contrast notes), Typography, Spacing, Borders &
  Shadows, Radii, Motion, and Logo (usage on light and dark surfaces, minimum size, clear space).
- **FR-014**: Foundation pages MUST read token values from the live token definitions, so they
  cannot drift from the code.
- **FR-015**: The workshop MUST be branded with the Drozdimate logo and brand colors.
- **FR-016**: The workshop MUST run automated accessibility checks on every story; violations are
  fixed or documented with a justification.

**Logo**

- **FR-017**: The logo (bird mark listed and reproduced under Provided Assets) MUST be available
  as a reusable, accessible element that inherits its color from context, with an accessible name
  when it is meaningful and hidden from assistive technology when decorative.
- **FR-018**: The logo MUST also serve as the application favicon.

**Primitive components** (each built on the matching Base UI headless primitive where one exists,
starting from the CSS shown in the Base UI documentation and then restyled with semantic tokens)

- **FR-019**: **Button** MUST offer variants primary, secondary, ghost and danger (outlined with a
  warning icon, never a filled red), sizes small, medium and large, an optional leading/trailing
  icon slot, full-width layout, and states default, hover, active (pressed into shadow),
  focus-visible, disabled and loading. It MUST be
  renderable as a link for navigation while keeping link semantics.
- **FR-020**: **IconButton** MUST share Button's variants, sizes and states, render a square target,
  and require an accessible label (with an optional tooltip-style visible hint deferred to a later
  feature).
- **FR-021**: **Link** MUST style inline and standalone links with an underline or equivalent
  non-color cue, distinct hover, focus-visible and visited-neutral states, and an external-link
  indicator with an accessible "opens in new tab" hint when applicable.
- **FR-022**: **Field** MUST compose a label, a control slot, an optional description and an error
  message, with required marking (the native required state plus a visual asterisk; optional
  fields are unmarked), disabled and invalid states, and programmatic association of all parts.
  It MUST ship with a single-line text input control; other controls (text area, select, radio
  group) come in later features.
- **FR-023**: **Checkbox** MUST support unchecked, checked, indeterminate, disabled, invalid and
  focus-visible states, and work inside a Field with label and error.
- **FR-024**: **Switch** MUST support off, on, disabled and focus-visible states, show its state by
  position and shape (not color alone), and work inside a Field with label and description.
- **FR-025**: **Card** MUST provide a static surface with optional header, body and footer regions,
  and an interactive variant (whole card as one link target) with hover, press and focus states.
  A card that acts as a button target is deferred to a later feature.
- **FR-026**: Each component MUST have stories covering every variant and state listed above, plus
  a long-content story and a keyboard-interaction story where relevant.
- **FR-027**: Each interactive component MUST have automated interaction tests for its states and
  keyboard behaviour, querying by role and label.
- **FR-028**: Each component MUST be reviewed and approved by the developer in the workshop before
  any feature page uses it; the review outcome is recorded.
- **FR-029**: Components MUST NOT contain raw colors, sizes, font names, shadows or durations; all
  come from semantic tokens.

### Key Entities

- **Palette token**: a named raw design value (for example red-600, ink-900); belongs to a family
  and a step.
- **Semantic token**: a named role (surface, text, primary, border, focus, danger, ...) that points
  to a palette token or scale value; the unit that themes override.
- **Theme**: a named assignment of every semantic token to a value; light is the first and only
  theme in this feature.
- **Style building block (mixin)**: a reusable bundle of Neo-Brutalist rules (surface, interactive,
  focus ring) that components compose.
- **Component**: a primitive UI element with variants, states, stories, tests and a review status.
- **Foundation page**: a workshop page documenting one token group from live values.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of text and essential UI color pairings defined by the light theme pass WCAG 2.2
  AA contrast, verified by the workshop's accessibility checks and the contrast notes on the Colors
  page.
- **SC-002**: 0 raw color, size, font or shadow values appear in component styles; a search of the
  component style files finds only token references.
- **SC-003**: All primitives (Button, ButtonLink, IconButton, Link, Field, Checkbox, Switch, Card,
  Logo) have stories
  for every listed variant and state, and every story reports 0 unresolved accessibility violations.
- **SC-004**: Every interactive primitive can be fully operated with the keyboard alone, with a
  visible focus indicator at every step. Interaction tests confirm keyboard operation and focus
  order; the keyboard-only walkthrough in quickstart §4 confirms the focus indicator is visible.
- **SC-005**: Changing one semantic token updates every component and foundation page that uses it
  with a single edit.
- **SC-006**: A developer new to the project can find the right token for a color, spacing or
  shadow from the foundation pages in under 1 minute.
- **SC-007**: The developer approves every primitive in the review checkpoint (possibly after
  revisions) before the feature is closed.
- **SC-008**: At 320 px viewport width and at 200% zoom, no foundation page or component story shows
  horizontal page overflow.

## Assumptions

- **Palette direction**: Brand colors are a starting point, not fixed values. The red is tuned to a
  saturated crimson that keeps AA contrast with light text on it; the plum `#240B36` becomes the
  ink used for text, borders and shadows. Surfaces use a warm off-white "paper" neutral rather than
  pure white. Exact values are chosen in planning and approved in the workshop.
- **Base UI CSS baseline**: For every component that has a Base UI counterpart (Button, Field,
  Input, Checkbox, Switch, and others later), the starting styles are copied from the Base UI
  documentation's CSS Modules example and then converted to tokens and the Neo-Brutalist mixins.
  The agent fetches that CSS from the Base UI docs; if a page cannot be fetched, it asks the
  developer to paste it.
- **Components without a Base UI counterpart** (Link, Card, IconButton as a Button variant) are
  built from semantic HTML using the same token and mixin rules.
- **Logo**: The provided bird mark is a single-color mark drawn in white (`fill="white"`). The
  implementation converts the fills to inherit color from context so it works on the light theme.
  The original file (see Provided Assets) stays unchanged as the source of truth.
- **Asset location**: Assets live in this feature folder until implementation. Implementation then
  moves them (not copies) into the frontend source tree, so each binary exists once in the
  repository.
- **Icons**: IconButton and Button icon slots accept any icon element; choosing an icon library is
  part of planning, not this spec.
- **Fonts**: Both supplied fonts were checked on 2026-12-17. Both are under SIL OFL 1.1, according
  to the OFL.txt shipped with each, which allows bundling, self-hosting and commercial use. Their
  character tables contain every Czech letter (áčďéěíňóřšťúůýž and capitals) plus „ “ – €. Space
  Grotesk ships as one variable file with a weight axis of 300–700, so the static per-weight files
  are not needed.
- **Scope boundaries**: Dark theme, theme switching UI, Textarea, Select, RadioGroup, Dialog, Menu,
  Toast, Table and form-library binding (`useAppForm`) are out of scope; they follow in later
  features using this foundation.
- **Audience**: The workshop is a development tool used locally; publishing it as a hosted site is
  out of scope.
- **Language**: Component copy and docs are in English; sample text includes Czech to verify
  diacritics, as user-facing copy may later be Czech.
- **Dependencies**: The existing Vite + React frontend in `src/frontend` and the project
  constitution (Design system, Accessibility, Responsive design and Frontend tests sections).

## Provided Assets

All paths are relative to the repository root. The assets were moved here from this feature's
`assets/` folder with `git mv` on 2026-12-19 (research R-09, R-10).

| Asset | Path | License |
|-------|------|---------|
| Logo (bird mark) | `src/frontend/src/assets/brand/bird.svg` | Owned by the developer |
| Space Grotesk, variable, wght 300–700 | `src/frontend/src/assets/fonts/space-grotesk/SpaceGrotesk-VariableFont_wght.ttf` | SIL OFL 1.1 (`src/frontend/src/assets/fonts/space-grotesk/OFL.txt`) |
| Space Mono Regular | `src/frontend/src/assets/fonts/space-mono/SpaceMono-Regular.ttf` | SIL OFL 1.1 (`src/frontend/src/assets/fonts/space-mono/OFL.txt`) |
| Space Mono Bold | `src/frontend/src/assets/fonts/space-mono/SpaceMono-Bold.ttf` | SIL OFL 1.1 |
| Space Mono Italic | `src/frontend/src/assets/fonts/space-mono/SpaceMono-Italic.ttf` | SIL OFL 1.1 |
| Space Mono Bold Italic | `src/frontend/src/assets/fonts/space-mono/SpaceMono-BoldItalic.ttf` | SIL OFL 1.1 |

### Logo source

The original artwork as supplied (364×319, white fills on transparent):

```svg
<svg width="364" height="319" viewBox="0 0 364 319" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M0 318.369C0 318.369 141.175 114.482 190.086 51.2442C238.997 -11.9935 325.549 9.81264 325.549 51.2442V55.6054L363.785 82.8631L323.364 105.759C252.355 274.757 95.0429 323.82 0 318.369ZM42.6054 295.473C42.6054 295.473 179.161 101.398 211.935 58.8764C246.893 21.806 304.793 30.5284 303.7 55.6032V67.5988L323.364 80.6825L305.885 91.5855C243.616 244.228 113.614 288.931 42.6054 295.473Z" fill-rule="evenodd" clip-rule="evenodd" fill="white"/>
<path d="M105.968 133.017C46.9756 122.114 21.8493 79.5923 21.8493 79.5923L4.37012 88.3147C4.37012 88.3147 32.7737 139.559 102.69 152.643L105.968 133.017Z" fill="white"/>
<path d="M128.909 104.67C63.362 87.2248 44.7904 35.9805 44.7904 35.9805L24.0339 43.6126C24.0339 43.6126 44.7904 104.67 123.447 126.476L128.909 104.67Z" fill="white"/>
<path d="M149.666 71.9601C93.9509 56.6958 75.3792 0 75.3792 0L52.4377 6.54183C52.4377 6.54183 71.0094 75.231 143.111 94.8565L149.666 71.9601Z" fill="white"/>
<path d="M267.678 86.295C274.627 86.295 280.261 81.1049 280.261 74.7025C280.261 68.3 274.627 63.1099 267.678 63.1099C260.728 63.1099 255.095 68.3 255.095 74.7025C255.095 81.1049 260.728 86.295 267.678 86.295Z" fill="white"/>
</svg>
```
