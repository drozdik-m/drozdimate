# Implementation Plan: Settings Pages

**Branch**: `014-settings-pages` | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/014-settings-pages/spec.md`

## Summary

The one long Settings page becomes an overview with cards and four pages: General, Estimation, Risks and Warranty. "Settings" gets a submenu like that of "Documents", and
the warranty gets "Use default".

Almost everything is in the frontend. The forms, their API calls and their conflict handling stay. The parts of `ProjectSettingsPage` move to pages of their own, and
the submenu, the clickable card and the defaults action exist already.

## Technical Context

**Language/Version**: TypeScript ~5.9 strict, React 19.2; C# on .NET 11 for one constant.

**Primary Dependencies**: TanStack Router, Query and Form, Base UI, lucide-react. No new packages.

**Storage**: unchanged.

**Testing**: Vitest with RTL and MSW; Storybook browser tests; one assertion in a server test; manual checks ([quickstart](./quickstart.md)).

**Target Platform**: evergreen browsers from 320 points wide; mouse, touch and keyboard.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**: none of its own. The project is loaded already. Only the Risks page still needs the work items, so the other pages no longer ask for them. The menu
measures its place at most once per frame while the page is scrolled.

**Constraints**: no stored value and no API answer changes; typed text is never lost without a question; no `px`; WCAG 2.2 AA.

**Scale/Scope**: 4 new pages; 1 page rewritten as the overview; 6 new routes; 2 new components, 5 changed; 3 new hooks; 1 server constant.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | Domain unchanged. The default stays `Warranty.Default` |
| Writes are commands, reads are queries; separate contracts (II) | Pass | None added |
| Schema in the SQL project; user publishes (III) | Pass | No schema change, no publish checkpoint |
| Unit and integration tests (IV) | Pass | No new endpoint or domain type; the new constant is compared with the domain |
| Endpoints, policies, access guards (IX) | Pass | None added or changed |
| UI components listed, Storybook, review before pages (V) | Pass | [frontend](./contracts/frontend.md#components); checkpoint C1 |
| Generated API types, TanStack Query, no `any`, no business rules in the client (VI) | Pass | The client repeats one default, as it does for the estimation settings |
| Relative units only | Pass | Existing tokens and mixins |
| Every new page declares its breadcrumb | Pass | [Addresses and breadcrumbs](./contracts/frontend.md#addresses-and-breadcrumbs) lists text, icon and parent |
| Accessibility, responsive design | Pass | FR-007, FR-008, FR-011; manual check |
| Library first, no app-side helpers (`CLAUDE.md`) | Pass | No server helper |
| Open decisions asked, not assumed (VII) | Pass | None open. The spec lists its assumptions; the amendment goes to C2 |

**Gate result**: pass, before research and after design. No deviations.

## Decisions

1. One route per page below `settings`; unknown addresses lead to the overview ([R-01](./research.md#r-01-one-route-per-settings-page)).
2. Name, icon and text of each page in one list. A page without a route does not compile ([R-02](./research.md#r-02-one-definition-of-the-pages)).
3. The folding of the submenu becomes a hook shared with Documents ([R-03](./research.md#r-03-folding-of-the-submenu)).
4. Links and cards that open a whole page move the focus to its heading with the existing `focusHeading`; only the calculation keeps a hash
   ([R-06](./research.md#r-06-links-to-an-explanation)).
5. "Use default" works as in the estimation settings ([R-09](./research.md#r-09-use-default-of-the-warranty)).
6. A menu taller than the room below its top edge scrolls inside itself, chosen by the developer. A small hook measures that room
   ([R-11](./research.md#r-11-a-menu-taller-than-the-room-for-it)).
7. The four pages come before the overview, so the cards have addresses to link to ([R-12](./research.md#r-12-order-of-the-work)).

## Checkpoints

- **C1 (after each component and its stories, one question each)**: the developer reviews in Storybook the submenu with icons and the scrolling menu (C1a), the cards with
  their texts (C1b), and the warranty form with "Use default" and its new text (C1c). The overview and the menu of a project use them after that (FR-017).
  `WarrantyForm` and the frame of the menu change in place and are in use already, so nothing is committed before their review.
- **C2 (any time)**: the developer approves the [amendment](./contracts/constitution-amendment.md).

**Order**: `useSubmenu` with the existing menu tests green; the list, the four pages and their routes from approved parts, while `/settings` keeps today's page; then
by story ([tasks](./tasks.md)): menu component, C1a, menu and links; cards, C1b, overview; warranty form, C1c; C2.

The overview and the links change together: the old hashes stop working as soon as `/settings` is the overview.

## Project Structure

### Documentation (this feature)

```text
specs/014-settings-pages/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/{frontend,constitution-amendment}.md
├── checklists/{requirements,readiness}.md
└── tasks.md                                      # /speckit-tasks
```

### Source Code (repository root)

```text
.specify/memory/constitution.md                   # C2: rule and check list item
specs/012-project-risks/risk-texts.md             # one sentence, with the code that a test compares

src/
├── Drozdimate.Business.Api/Projects/ProjectLimits.cs            # + WarrantyDefault
├── Drozdimate.Server.Tests/Projects/CreateProjectTests.cs       # + the constant equals Warranty.Default and the answer
└── frontend/src/
    ├── app/router/
    │   ├── routes.tsx                            # settings with children
    │   └── breadcrumbs.test.tsx
    ├── components/layout/SectionLayout/          # NavSubItem: + icon; Nav: fits its room (2 hooks NEW); stories, test
    ├── test/projectMenu.ts                       # NEW: shared go() of four test files
    └── features/projects/
        ├── settingsPages.ts                      # NEW: path, icon, text, description
        ├── limits.ts                             # + defaultWarranty
        ├── index.ts                              # + pages, settingsPages
        ├── hooks/useSubmenu.ts                   # NEW
        ├── components/
        │   ├── ProjectSectionMenu.tsx            # Settings as a group
        │   ├── SettingsCards.tsx                 # NEW, with styles, stories, tests
        │   ├── SettingsPageLayout.tsx            # NEW, with styles
        │   ├── WarrantyForm.tsx                  # + "Use default", new text, stories, tests
        │   ├── DeleteProjectArea.tsx             # h3
        │   └── RiskDetailsPanel.tsx              # link
        ├── estimation/notes.tsx, risks/riskTexts.tsx            # links; one sentence of the risks
        ├── pages/
        │   ├── ProjectSettingsPage.tsx           # becomes the overview
        │   └── {General,Estimation,Risks,Warranty}SettingsPage.tsx   # NEW
        └── *.test.tsx                            # see contracts/frontend.md
```

**Structure Decision**: the existing frontend structure. The settings pages belong to the `projects` feature, like the page they come from.

## Library suggestions (MartinDrozdik.DDD)

None.

## Findings outside this feature

- **Feature 013 asked about the locale of `NumberField`**, which makes the shares of areas read "2,5" as 25 in an English browser. It is still open, and this plan does
  not change it.

## Complexity Tracking

No violations to justify.
