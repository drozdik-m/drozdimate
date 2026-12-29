# Frontend: Settings Pages

**Feature**: [../spec.md](../spec.md) | **Research**: [../research.md](../research.md)

Paths without a folder are below `src/frontend/src/features/projects`.

## Addresses and breadcrumbs

All below `/projects/{projectId}`. Parent crumbs are "Projects > *project name*", and for the pages also "Settings", which links to the overview.

| Address | Page | Crumb | Icon |
| --- | --- | --- | --- |
| `/settings` | `ProjectSettingsPage`, the overview | Settings (existing) | `Settings` |
| `/settings/general` | `GeneralSettingsPage` | General | `SlidersHorizontal` |
| `/settings/estimation` | `EstimationSettingsPage` | Estimation | `Calculator` |
| `/settings/risks` | `RisksSettingsPage` | Risks | `ShieldAlert` |
| `/settings/warranty` | `WarrantySettingsPage` | Warranty | `Wrench` |
| `/settings/{anything else}` | Redirects to `/settings` | inherited | |

Hash: `/settings/estimation#calculation` unfolds "How it is calculated" and moves the focus there. Any other hash is ignored. The cards and the links "Estimation settings"
and "How risks are rated" pass the state `focusHeading` ([R-06](../research.md#r-06-links-to-an-explanation)).

## Components

| Component | State | Notes |
| --- | --- | --- |
| `Card`, `Button`, `NumberField`, `Collapsible`, `UnsavedChangesDialog`, `Breadcrumbs` | Exist | Unchanged |
| `SectionLayout.NavSubItem` | Changed | Optional `icon`; reviewed at C1 |
| `SectionLayout.Nav` | Changed | As high as the room below its top edge at most, and scrolls inside itself ([R-11](../research.md#r-11-a-menu-taller-than-the-room-for-it)); reviewed at C1 |
| `SettingsCards` | **New** | Reviewed at C1 |
| `WarrantyForm` | Changed | "Use default" and the text of FR-018; reviewed at C1 |
| `SettingsPageLayout` | **New** | Column, heading, guard and dialog, with the styles of today's page. No story: a page in use shows all of it |
| `ProjectSectionMenu` | Changed | "Settings" becomes a group |
| `DeleteProjectArea` | Changed | Its heading becomes an `h3` |

### `SectionLayout.NavSubItem`

`icon?: ReactElement`, shown before the name and hidden from assistive technology. The name keeps being cut to one line.

**Stories**: `GroupWithIcons` (two unfolded groups: documents without icons, settings with), `GroupWithIconsMobile`, `TallerThanRoom` (a
block as high as the header and project name above the menu, 50 documents, both groups unfolded, the last entry current and in sight), `TallerThanRoomScrolled` (the same
menu at the middle and the end of the page, and back at its top).

### `SettingsCards`

| Property | Meaning |
| --- | --- |
| `projectId: string` | For the addresses |

A list named "Settings pages" with one interactive card for each entry of `settingsPages`: icon and title (`h3`) with the link, below it the description. The link is
described by that text. One column on phones, a grid from `sm`.

**Stories**: `Desktop`, `PhoneWidth`, `KeyboardFocus`. Hover and pressed are checked with the pointer in `Desktop`, as in the stories of `Button`.

### `WarrantyForm`

"Use default" is a secondary button before "Save". The new property `projectId` gives the address of the link to the Risks section.

**New story**: `DefaultAvailable` (stored 30; its play function chooses "Use default" and finds 20 in the field). `Default` shows the action unavailable. `Actions` wraps
at phone width.

### `SettingsPageLayout`

| Property | Meaning |
| --- | --- |
| `page` | The entry of `settingsPages`; its `text` is the `h2` |
| `hasUnsavedChanges?: boolean` | The guard asks before the member leaves |
| `children` | The content |

## Hooks

| Hook | Contract |
| --- | --- |
| `useSubmenu(root, { quiet })` | `root` is the address of the section, `quiet` lists parts below it that do not unfold the submenu (`new` for documents). Returns `opened`, `expanded`, `setExpanded` |
| `useRoomBelow(ref)` | In `SectionLayout`. Keeps `--top-edge` of an element at its distance from the top of the window; the styles make the height from it |
| `useCurrentInSight(ref)` | In `SectionLayout`, taken from its list of entries. Brings the current entry into sight inside a box that scrolls |
| `useFocusHeading()` | Exists. Used by the overview and `SettingsPageLayout` |

## Wording

| Place | Text |
| --- | --- |
| Heading of the overview | Settings |
| Arrow beside "Settings" | Show settings pages / Hide settings pages |
| Cards | FR-010, word for word |
| Action of the warranty | Use default |
| Text of the warranty; second sentence of the risks | FR-018, word for word. `risk-texts.md` of feature 012 changes together with the code, because a test compares both |

## Tests

| File | Covers |
| --- | --- |
| `SectionLayout.test.tsx` | An entry with an icon keeps its name. Height and scrolling need a real browser and are checked in the stories `TallerThanRoom` and `TallerThanRoomScrolled` |
| `components/SettingsCards.test.tsx` | Order, names, texts, addresses, description of each link |
| `components/WarrantyForm.test.tsx` | "Use default" with 30, 20, an empty field, 101 and 2,5; nothing stored before "Save"; the error disappears; unsaved changes are reported; the new text and its link |
| `projectSectionMenu.test.tsx` | Settings: order, folding, marks, a loaded address, independence from Documents, reaching the arrow and the entries with Tab. The tests for Documents guard `useSubmenu`. Three of them looked for any button in the menu and now look for the arrow of Documents |
| `projectSettings.test.tsx` | Content of each page (FR-002) and nothing of the others; the three links of FR-006 with their focus; an unknown address; an earlier hash; the focus after opening a card; a warning between two settings pages and on the way to the overview; saving on one page and then on another without a conflict |
| `app/router/breadcrumbs.test.tsx` | The five addresses and an unknown one |
| `estimation/texts.test.tsx`, `risks/riskTexts.test.tsx`, `components/{RiskDetailsPanel,WorkItemColumnHeadings}.test.tsx`, `WorkItemColumnHeadings.stories.tsx`, `projectRisks.test.tsx`, `projectWorkItems.test.tsx` | The new addresses of the links |
| `projects.test.tsx` | Rename and delete on `/settings/general`; "Settings" in the menu opens the overview |

- Two tests of `projectSettings.test.tsx` keep several changed forms on one page. That can no longer happen; the warning between pages replaces them.
- Tests that use "Delete project" or the name field to see that Settings has opened look for the heading of the overview instead.
- `src/test/projectMenu.ts` replaces the four `go(name)` helpers ([R-10](../research.md#r-10-two-links-named-risks)).
