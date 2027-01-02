# Research: Modules and Variants

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

Each item records a decision, why it was taken, and what else was considered. The developer's decisions are in the [plan](./plan.md#decisions).
"012 R-05" means item R-05 of [feature 012](../012-project-risks/research.md).

## R-01 Packages

**Decision**: no new packages. Base UI 1.10 has the combobox and select, dnd-kit sorts the lists, and lucide 1.94 has `Blocks` for the section and `CircleSlash` for entries outside the variant.

## R-02 Where modules and variants live

**Decision** (*decided by the developer*): `Project` owns one `VariantPlan` (child entity, 1:1, created in `Project.Create`). It owns the modules and the variants, because a variant refers to modules and deleting a module
changes both. It has one version.

- The reasons for a container are those of 010 R-02 and 012 R-02: a version in its own row does not refuse a rename of the project, and `null` means "not loaded".
- It is small (at most 30 modules, 10 variants and 300 ticks), but most requests do not need it. So it is not loaded with every project, as the other lists are not (deviation 1 in the plan).
- Projects stored before this feature have no plan. The developer deletes all local projects at checkpoint C1. Nothing is migrated.

**Alternatives considered**: two lists directly on `Project` with two more versions in its row, as for areas (each tick would collide with a rename and repeat it); two containers (deleting a module would write both).

## R-03 How an entry points to its module

**Decision**: a nullable `ModuleId` on `ProjectWorkItem`, `ProjectRisk` and `ProjectBoundary`, with a foreign key **without** a cascade, because SQL Server refuses a second cascade path from `Project` (error 1785). The domain
clears it when a module is deleted. EF maps it with `ClientNoAction`, as the links of a risk (012 R-04).

- **Followed modules are never stored.** Domain and browser derive them from the tree and the link of a risk. Nothing has to be kept in step when items move.
- **Deleting a project** needs no further loading. SQL Server checks keys without an action after all cascades, as for boundaries and documents.
- **Deleting a module** loads all work items, risks and boundaries and writes each row that had it. A branch needs only one row for everything below it. The quickstart measures the worst case of 2,000 entries.

**Alternative considered**: one table of assignments with a column for each kind of entry. It needs the same three keys, plus a check that exactly one is set, and every list would need a join.

**Measured** (2027-01-01, local server, 3 runs): deleting a module that 1,000 work items, 500 risks and 500 boundaries have as their own takes the server 1.0 to 1.2 seconds. The dialog closes 0.2 seconds later. This stays below the limit of 2 seconds.

## R-04 Two members assign the same entry

FR-018 asks for two things: an assignment never refuses an edit of the same entry, and two assignments never overwrite each other unnoticed.

**Decision** (*decided by the developer*): each entry gets a version of its own for its module, `ModuleConcurrencyToken`, as work items have one for the estimate. The request names the version the member saw. When it is another one by now, the answer
is 409 `EntryModuleChanged`.

- It is new whenever the own module is set or removed, also by an assignment above, a move, or the delete of the module. The other versions of the entry stay as they are, so no edit of text, details, estimate or place is refused, nor the other way
  round.
- All versions stand in the same row. When two saves of one row meet, the later one runs again on fresh data (`ProjectRaces`), and the domain then compares only the version that matters.
- Work items also give `WorkBreakdown` a new version, which never leaves the server. One member assigns a branch while another assigns an item below it: they write different rows, and without a shared version both would be stored, although FR-016
  allows one own module on the way to a leaf. Risks and boundaries have no such rule, so their lists keep their version.

**Alternative considered**: the request names the module the member saw. No columns, but a module that was changed and changed back counts as unchanged.

## R-05 An assignment against the delete of its module

Neither save writes a row the other one checks, as in 012 R-05.

**Decision**: a violation of one of the four new foreign keys counts as a lost race. The change runs again on fresh data: the assignment is refused with `ModuleNotFound`, or the delete finds more entries than the member saw and is
refused with `ModuleEntriesChanged`.

The three new unique indexes (name of a module, name of a variant, one tick per module and variant) count as lost races too. The domain then answers with the taken name, or sees that the tick is there.

## R-06 One own module on each way to a leaf

**Decision**: `WorkBreakdown` keeps the rule in every method that changes the tree or a module.

| Change | What happens to own modules |
|---|---|
| Assign to an item that follows another one | Refused with 409 `WorkItemFollowsModule`. The browser does not offer it, so someone else was faster |
| Assign to a branch | Those below are removed and returned, so the undo can restore them |
| Move | Kept, unless the new parent has or follows a module. Then all in the moved subtree are removed and returned |
| Duplicate | Copied. The copy is a sibling, so it follows the same item as the original |
| Delete | Kept in the copy |
| Undo of a delete | Restored, except those of deleted modules, and all of them when the new parent has or follows a module |

`RestoreWorkItems` refuses a copy with two own modules on one way (`WorkItemRestoreInvalid`), as it refuses a broken tree.

## R-07 Undo of an assignment to a branch and of a move

**Decision**: a request of its own, `PUT …/work-items/{itemId}/module/restore`, with the former module of the branch, the modules below, and the versions
from the answer that removed them. Everything returns in one step or not at all.

- It is refused with `EntryModuleChanged` when the module of the branch has another version by then, and with `WorkItemFollowsModule` when an item above the branch has a module by then. The second can happen between the two requests after a move.
- An item below is skipped when it is gone, moved away, has another version, its module was deleted, or another item on its way has a module by then ([R-06](#r-06-one-own-module-on-each-way-to-a-leaf)). A branch whose former module was deleted gets none. The answer names the items that changed, so the browser can say how many were skipped.
- **After a move** that removed own modules (*decided by the developer*), "Undo" is two changes of the queue: move the item back to its former place, then restore with the same request. When the former place is gone, the move is refused as any other,
  and nothing is restored.
- The message offers "Undo" for ten seconds, as after a delete. The "Undo" menu of the section stays for deletes.

**Alternative considered**: one request per item. A failure in the middle would leave a mix of both states.

## R-08 What a variant contains

**Decision**: one type decides, `VariantContent` in the domain and `variantContent.ts` in the browser. It gets the modules of a variant, or nothing for "All work", and the **complete** lists. It answers which entries are in it.

1. Derive the module of every work item in one walk from the top.
2. A leaf is in the variant when it has no module or one of the variant. Leaves are found among all items.
3. A branch is in it when one leaf below it is.
4. Risks and boundaries by FR-017 and FR-024.

All calculations then get the filtered lists and **stay as they are**. A branch whose children are all outside is not in the filtered list, so it can never look like a leaf and its kept estimate never counts. A branch in the list
always has a child in it, so it stays a branch.

"All work" filters nothing, so its numbers are those of before (SC-004). Tests compare both for the Test Project.

**Alternative considered**: a variant as a parameter of every calculation. More code, and each place could forget it.

## R-09 Where the numbers are calculated

**Decision**: as in 012 R-09 and 015. The domain has the rules, and `Project.CalculateSummary(variantId)` serves the export. The browser calculates the same for the screen, because numbers have to include changes on their way. Both test the
example of FR-033 and the [numbers of the seed](./seed-modules.md#expected-numbers). The lists of modules and variants contain no calculated number.

The to-dos 2, 4, 8 and 11 look at the whole project, so `SummaryCalculator` and `summarize()` get both the whole lists and those of the variant.

## R-10 Two lists for the browser

**Decision**: `GET …/modules` and `GET …/variants`, each with a query, a queue and "changes on their way" of its own, although the domain keeps both in one container.

- `ChangeQueue` owns exactly one list. Two queues on one answer would overwrite each other's half when one of them fetches it again.
- `ModuleQueue` builds on `TextListQueue` of 012 R-10 with the name as the text. `VariantQueue` builds on `ChangeQueue`.
- Modules have no duplicate and no undo of a delete, but `TextListQueue` asks every subclass to send them. The members for these requests become optional there, so `ModuleQueue` needs no empty ones. Risks and boundaries keep theirs, and their tests
  pass unchanged.
- Deleting a module or a variant is no change of the queue, because it asks first and has no undo. The dialog waits for the changes on their way, sends the delete and stays open until it is answered, as for areas. Afterwards the lists that
  changed are fetched again: modules, variants, work items, risks and boundaries.
- `VariantsProvider` is the innermost provider in `ProjectLayout`, outside of `ExportProvider`. It also holds the chosen variant.

## R-11 "New module…" at an entry

**Decision**: two requests, one after the other. The name goes to the `ModuleQueue`. When the module is stored, the entry is assigned. Until then the row shows that it is being saved. When the name is refused, the choice stays open
with the reason, and nothing is assigned.

`ChangeQueue` gains `whenStored(key)`, which resolves with the id or fails. Both steps go on when the member changes the section.

**Alternative considered**: one request that does both. It would have to exist for three kinds of entries, and repeat the rules for names in each.

## R-12 The chip in a row

**Decision** (place *decided by the developer*): a row draws only a button with the state of FR-020. One `ModulePicker` for each list opens beside the pressed button. So 1,000 rows carry 1,000 buttons and no popover (SC-009).

**Width in Work items.** The name needs 80 points on level 8 (005 FR-013). Four numbers (304), four actions (112), the handle, the indent and the two icons on level 8 (208) leave:

| Width of the list | Without the chip | With a column of 8rem (128) |
|---|---|---|
| 48rem (768) | 144 | 16, too little |
| 53rem (848) | 224 | 96 |
| 930 points, at a screen of 1280 | 306 | 178 |

- So the column stands between name and numbers from 53rem on. Below that, and on touch at every width, the chip stands on a second line of the rows that have one, and "Module" is in the menu of the row.
- 53rem is no breakpoint of `_breakpoints.scss`. It gets a name of its own beside the sizes in `_workItemSizes.scss`, because only this list needs it.
- On touch, the actions are one menu at every width while the project has modules, because FR-020 asks for the menu there.
- The headings and the rows of the areas get the same column, so the numbers stay in line. Without modules, no column exists (FR-021).

**Risks and Boundaries** have their own column after the text from the `md` width on. Below it, the chip joins the second line.

**Order risk**: the story with 1,000 rows and the one with level 8 at 53rem come first.

**Measured** (2027-01-01, production build of Storybook, Chromium, 1,920 by 950 points, 7 runs each; the times contain the start of Storybook):

| 1,000 rows | Opening, median | Opening, slowest | Key to paint in a name, median | 95 % |
|---|---|---|---|---|
| Without modules | 1.85 s | 1.94 s | 9 ms | 20 ms |
| A third own, a third followed, a third none | 1.94 s | 2.04 s | 10 ms | 21 ms |

The name on level 8 is 86 points wide at 53rem, where the column starts, 206 at 64rem, and 86 on a phone with touch. So the 80 points hold, and typing stays as fast as before.

**Measured in the app** (2027-01-01, production build of the frontend, local server, Chromium, 1,920 by 950 points) with 1,000 work items, 500 risks, 500 boundaries, 30 modules and 10 variants, against SC-009:

| From the action to the new numbers on screen | Median | Slowest |
|---|---|---|
| Choosing a variant on the Summary | 45 ms | 65 ms |
| Choosing a variant in Work items | 304 ms | 411 ms |
| Choosing a variant in Risks | 240 ms | 314 ms |
| Key to paint in a name, with a variant | 9 ms | 15 ms |
| Key to paint in a name, with "All work" | 8 ms | 12 ms |
| Pressing a row in "Assign several" until its chip shows | 63 ms | 79 ms |
| One frame while a row is dragged | 17 ms | 22 ms |

Ticking a module in a card shows the new totals after 49 ms (median).

## R-13 The choice of a module

**Decision**: a new `ModulePicker` with the Base UI combobox whose input stands inside the popup. Order: modules, "No module", "New module…". The stored module is marked.

- Typing filters by any part of the name, ignoring case and accents. When nothing matches, "New module…" takes over the typed text.
- "New module…" turns the popup into one input with "Add and assign".
- For a followed module, the same place opens a `Popover` with the note and the link instead.
- `ComboboxField` stays as it is: it is a labelled field whose input is always visible.

## R-14 Colors

**Decision**: `ModuleColor` is a `StaticEnumeration` with ten names. The shades are tokens of the browser only, three for each color: surface, mark (border and dot) and text. The values below are a proposal for the workshop (FR-004).

| Color | Surface | Mark | Text | Text on surface | Mark on white |
|---|---|---|---|---|---|
| Violet | `#EFE4FF` | `#8B3FE0` | `#57189B` | 8.6 | 5.4 |
| Indigo | `#E2E4FF` | `#5257D6` | `#2C2F96` | 8.6 | 5.7 |
| Blue | `#DDE9FF` | `#2F6BEA` | `#14337F` | 9.5 | 4.8 |
| Cyan | `#D5F1FA` | `#0B86AD` | `#06495F` | 8.4 | 4.2 |
| Teal | `#D3F2EC` | `#0B8A78` | `#064C42` | 8.3 | 4.3 |
| Olive | `#EDF0CC` | `#7A8212` | `#454A08` | 8.0 | 4.2 |
| Orange | `#FFE8D1` | `#D65F0B` | `#6E2F00` | 8.6 | 3.8 |
| Brown | `#F0E2D6` | `#9A6338` | `#5A3416` | 8.5 | 5.0 |
| Pink | `#FFE0F0` | `#D42E86` | `#851150` | 7.8 | 4.6 |
| Gray | `#E6E6EA` | `#6E6E7A` | `#3A3A44` | 9.0 | 5.0 |

- The contrasts are calculated. All texts have at least 7.8 to 1, and all marks at least 3.2 to 1 on every surface they stand on. `contrastPairs.ts` gets each pair, so the test of the theme keeps them.
- Risk levels use green, yellow and red. No module color does. A module chip also has a dot, and a risk level has none.
- The first color that the fewest modules have is chosen by the domain. The browser applies the same rule to a row that is not stored yet.

## R-15 Entries outside the variant

**Decision**: dimmed rows use the text color `--palette-ink-500` under the name `--color-text-outside` and no transparency. It has 6.2 to 1 or more on every surface of a row, while transparency would lower the contrast of everything in it,
chips included. In addition the block behind the row is hatched with fine gray lines (`--color-outside-line`), like blocked time in a calendar, and an icon with the text "Not in “Basic portal”" stands beside the name, which screen readers hear with it.

A branch outside the variant shows the sums of all leaves below it, as its "own numbers" (FR-026). A branch inside shows those of the variant. So the page adds up twice: once for the variant, once for everything.

**Alternatives considered**: a dashed border, which looked like a highlight in the Storybook review, and a gray tint, which looked like another level of the tree.

## R-16 The chosen variant

**Decision**: `localStorage` under `drozdimate.variant.{projectId}` with the id of the variant or `all`, read through `VariantsProvider`, so all sections share it during a visit.

- What is stored is looked up in the list each time. Nothing stored or an unknown id gives the first variant that has a module, else "All work" (FR-023). So totals do not drop while variants are being set up. An unknown id is not removed from the storage.
- While modules or variants load, or cannot be loaded, the chosen variant is **not known**, which is not the same as "All work". Everything that depends on it then shows a loading state or the reason with "Try again", never a number.
- The route of the project starts both reads without waiting, as for the documents in the menu. So they are usually there before a section opens.

**Alternative considered**: the address of each section. A link could then name a variant, but every link between sections would have to carry it.

## R-17 The report and its address

**Decision**: `/export/report?parts=…&variant={id}`. Without `variant` it is "All work", so addresses from before keep their meaning.

The export endpoint answers 400 `ExportVariantNotFound` for an unknown variant, as other references to something that is gone. 404 stays for the project. The report then leads to Export with a message.

## R-18 Modules not included in the export

**Decision**: the answer contains `variant` (id and name, or `null`) and `leftOutModules` (name and description, in order). The browser adds them to the exclusions when the detail is ticked. In "All work" the list is empty. Without a variant, the detail is not offered (SC-004), and the presets do not tick it.

- All numbers and lists of the answer are already those of the variant, so nothing of a left-out module can reach an export by mistake (SC-007). The link of a risk to an entry outside the variant is `null` in the answer.
- `emptyParts` gets the ticks as well, because Boundaries has content when its new detail is ticked and has content (FR-030).

## R-19 The cards

**Decision**: a grid of cards with CSS subgrid. Each card spans the same rows: name, actions, "Work in every variant", one row for each module, and the totals. So equal rows have equal heights, also when a long name wraps, and cards that
wrap to the next line form rows of their own.

- Cards are at least 16rem wide. A list of 930 points shows three beside each other. A phone shows one.
- Each card is a `fieldset` with the name of the variant as its legend, so a screen reader names the variant with the checkboxes. The grid is a box inside it, because browsers give a `fieldset` no subgrid.
- **Order**: `SortableList` is made for vertical lists, but dragging also works for cards in rows. With the keys, left and right move a card by one place, and up and down to the card above or below.
  The stories `MovedByKeyboard` and `MovedByPointer` move cards over wrapped lines, so the cards need no "Move earlier" and "Move later".

## R-20 "Assign several"

**Decision**: a mode of the page, not of the browser's selection. While it is on, a row draws one button over its whole area instead of its controls, named "Assign Online payments to Login page". The button for folding stays above it.

- One press is one request through the queue of the list. Nothing waits for an answer.
- Two presses on one row that are not sent yet become one request with the version that was stored before them.
- The rows keep their places, so the columns do not move when the mode starts.
- The arrow keys move between rows. Tab leaves the list.
- Starting the mode closes open inputs the way folding a branch does. Text that cannot be stored keeps the mode from starting, with the reason.

## R-21 Names of copies

"Basic user" becomes "Basic user (2)", or the next free number. A number at the end is replaced, so a copy of "Basic user (2)" is "Basic user (3)". When the name would be longer than 60 characters, the part before the number is shortened. Domain
and browser test the same cases.

## R-22 Library suggestions (MartinDrozdik.DDD)

`VariantPlan` contains the sixth and seventh list that numbers its positions without gaps (012 R-21). A base for ordered siblings in the library would replace all of them. It does not block this feature.

## R-23 Left-out modules in Boundaries and on the Summary

**Decision**: the browser takes them from the lists it already has, with `useLeftOutModules`. Export uses the same hook to tell whether its detail is empty. The server and its answers do not change.

- They are no boundaries: nothing is stored, and no list of boundaries contains them. So they cannot be edited, moved, assigned or linked to a risk by mistake, and the to-dos do not count them.
- In Boundaries the list has dashed lines and no white surface, because a surface with a shadow belongs to rows that can be edited. On the Summary, where nothing can be edited, a subheading and a tint are enough. The subheading stands above the box: as a row in the box of the written exclusions, it looked like one of them.

**Alternative considered**: read-only rows within the group "Exclusions". They would stand in a list that can be sorted, where each row has a handle and actions.

## R-24 Names within a text

**Decision**: names of variants and modules within a text get a soft background, `--color-highlight-surface`, through one component, `NameLabel`. Chosen by the developer in Storybook on 2027-01-02, because a name such as "All work without payments" reads like a part of the sentence.

**Alternatives considered**: quotes, which are the least visible and stay for texts without a style; a yellow marker line, which is loud in a note with many modules; and a bold name among lighter words, which takes weight from headings.
