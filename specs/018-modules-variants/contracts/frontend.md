# Frontend contract: Modules and Variants

**Feature**: [../spec.md](../spec.md) | **Research**: [../research.md](../research.md) | **API**: [http-api.md](./http-api.md)

Paths without a folder are below `src/frontend/src/features/projects`.

## Routes and menu

| Address | Page | Crumb |
| --- | --- | --- |
| `/projects/$projectId/variants` | `ProjectVariantsPage` **new** | `Blocks` "Variants", below the project |
| `/projects/$projectId/export/report?parts=…&variant=…` | `ProjectReportPage` | As before. Without `variant`: all work |

- `projectSections` gets `variants`. The menu shows it between Risks and Export.
- The route of the project starts the reads of modules and variants and waits for none. The route of Variants starts those of areas, work items, risks and boundaries too.

## Logic: `variants/`

| Module | Contract |
| --- | --- |
| `moduleQueue.ts` | `ModuleQueue` on `TextListQueue`: add, rename, describe, recolor, move |
| `variantQueue.ts` | `VariantQueue` on `ChangeQueue`: add, rename, tick, move, duplicate. Two ticks of one box that are not sent yet become one |
| `entryModules.ts` | `modulesOfWorkItems(items)` → own or followed module and its source for each item; `moduleOfRisk`, `moduleOfBoundary`; what a move and an assignment remove |
| `variantContent.ts` | `contentOf(variant, lists)` → which entries are in it ([R-08](../research.md#r-08-what-a-variant-contains)) |
| `variantNumbers.ts` | Numbers of a module and of a card, with the functions of `workItemTotals`, `riskEffort` and `projectSummary` |
| `chosenVariant.ts` | Reading and storing the choice, and what it means when it is unknown ([R-16](../research.md#r-16-the-chosen-variant)) |
| `VariantsProvider.tsx`, `useVariants()` | Both queues, the chosen variant, and its state: `loading`, `failed` or `known` |
| `useLeftOutModules.ts` | The modules that the chosen variant does not contain, for Boundaries, Summary and Export ([R-23](../research.md#r-23-left-out-modules-in-boundaries-and-on-the-summary)) |
| `useAssigning.ts` | Assigns one entry of a list, "New module…" ([R-11](../research.md#r-11-new-module-at-an-entry)) |
| `useAssignSeveral.ts` | The mode "Assign several", shown by `AssignSeveral.tsx`. Starting to add an entry ends it |
| `copyName.ts`, `nextColor.ts` | The rules of the domain for a row that is not stored yet |

**Changed**: `WorkItemQueue`, `RiskQueue` and `BoundaryQueue` gain the operation `assign`; risks and boundaries share it in `TextListQueue`. The one for work items also gains `restoreModules`, and the undo of a move that removed own modules. `ChangeQueue` gains `whenStored(key)`. `summarize()`, `todosOf()`, `useProjectEffort`, `useWorkItemsView` and
`useRisksView` take the content of a variant. `exportParts` gains `left-out-modules`, which is offered only in a project with a variant; `emptyParts` and `buildExport` know it; `projectExportQuery` and the address of the report carry the variant.

## Components

Built first, with stories at desktop and phone width, and reviewed one by one at checkpoint C2. All of them need the approval (FR-040).

| Component | Review | Stories |
| --- | --- | --- |
| `ModuleChip` **new** | C2a | Every color; own; followed; none, hovered and focused; name of 60 characters; beside a risk level |
| `ModulePicker` **new** | C2b | Own module; none; 30 modules; typing; nothing matches; "New module…"; name taken; note of a followed module; keyboard |
| `WorkItemRow` with the chip, `WorkItemAreaHeading` and `WorkItemColumnHeadings` with its column | C2c | Every state on levels 1 and 8; at 53rem and below it; touch; without modules; 1,000 rows (measured) |
| `RiskRow` with the chip | C2d | Every state; second line; without modules |
| `BoundaryRow` with the chip | C2e | As for a risk |
| `AssignBar` **new**, with rows in the mode | C2f | 3 and 30 modules; "No module" picked; an entry that follows; phone; keyboard |
| `ModuleRow` **new** | C2g | Full row; without description, effort or variant; details open with hint and colors; saving; not saved; changed by someone else; in MD |
| `NewModuleRow` **new** | C2h | Empty; name taken; at the limit |
| `DeleteModuleDialog` **new** | C2i | Entries of all kinds; one; none; grown meanwhile; failed |
| `DeleteVariantDialog` **new** | C2j | Asking; deleting; failed |
| `VariantCards` **new**, made of `VariantCard` **new** | C2k | 1, 3 and 10 variants; 0, 3 and 30 modules; names that wrap; not estimated; nothing estimated; the mark on the first and on the second card; moved over wrapped lines; 320 points; in MD |
| `NewVariantCard` **new** | C2l | Empty; name taken; at the limit; without any variant |
| `VariantSwitch` **new** | C2m | Basic portal; All work; 10 variants; long name; loading; failed; the (i) |
| `VariantsExplained` **new** | C2n | The empty section |
| Rows outside the variant | C2o | Work item, branch and risk, each beside one inside; hovered; focused; with each chip |
| `EffortSummary` **changed** | C2p | Project total of a variant, also with a long name; area total of a variant; "All work" as before |
| `RiskReserveSummary` **changed** | C2q | Of a variant; no reserve; "All work" as before |
| `ReportHeader` **changed** | C2r | With a variant; without |
| `ExportParts` **changed** | C2s | The new detail, ticked, empty and without its part; not offered |
| `LeftOutModules` **new**, with the switch and the rows of `BoundaryRow` outside the variant | C2t | On the page; one and 30 modules; without description; long texts; phone |
| `BoundarySummary` **changed** | C2u | Variant that leaves out modules; only such modules; phone; "All work" as before |
| `NameLabel` **new** | C2v | In a text and in a heading; a name that reads like a part of the sentence; long name on a phone |

Reused without a change: `SortableList`, `InlineEdit`, `Checkbox`, `SelectField`, `RadioGroupField`, `EffortUnitSwitch`, `Popover`, `AlertDialog`, `DescriptionEditor`, `EmptyState`, toasts.

### Properties worth fixing

| Component | Contract |
| --- | --- |
| `ModuleChip` | A button whose name says everything, such as "Module of Login page: Sign-in" or "Module of Upload and crop: Profile picture, from Profile picture" |
| `ModulePicker` | One for each list, placed at the pressed chip. Closing returns the focus to the chip, or to the menu of the row |
| `WorkItemRow` | Gets ready values (state, name, color, whether it is outside) and no list, so a memoized row renders only when they change |
| `ModuleRow` | The details below the row use `useAppForm`, as those of a risk. The name is edited in place |
| `AssignBar` | A `toolbar` at the top of the list that stays in view. Its choices are a radio group; on a phone a select |
| `VariantCard` | `fieldset` with the name as legend; rows from the subgrid of [R-19](../research.md#r-19-the-cards) |
| `VariantSwitch` | A `SelectField` with the label "Variant". Each choice ends with the color dots of its modules (`ModuleDots`), at most six places, then "+3". The dots are hidden from screen readers, because the (i) names the modules. It stands below the heading of the page, at the same place in all five sections |
| Entry outside | The name is followed by the icon `CircleSlash` with the text "Not in “Basic portal”" |

**Tokens**: `--color-module-<name>-surface`, `-mark` and `-text` for ten colors, `--color-text-outside` and `--color-outside-line`. Each pair joins `contrastPairs.ts` ([R-14](../research.md#r-14-colors)).

## Behaviour

- **Chosen variant not known** (loading or failed): totals, Summary and export wait or say why. Chips and "Assign several" are missing until the modules are there. Editing goes on.
- **Assign** while the entry itself is not stored yet: the queue sends it after the entry.
- **Cards** calculate once for each change of the lists. At the limits of SC-009 they may follow a typed estimate with `useDeferredValue`; the switch itself may not.
- **Deleting** a module or a variant first waits for the changes on their way, as for an area.
- **Reports** take the variant from the address, never from the device, so the switch in another tab changes nothing. Any answer 400 to a named variant counts as a variant that is gone.
- **Summary** shows only the error of the switch when the variants could not be loaded.
- **Risks** shows no chips until the work items are known, because a linked risk follows one.
- **Export** cannot be used while the variants load or after they failed, and says why.

## Wording

**Section**: "Variants". **Lists**: "Modules", "Variants". **Actions**: "Add module", "Add variant".

**Explanation** of the empty section: "Offer more than one version of this project" / "A module is a piece of the project. Pieces can be combined into a plan. Module examples: “Profile picture”, “Online payments”, “Outage map”. Work without a module is always included in all variants."

**Module row**: "87.3 MH", "1 not estimated", "5 work items · 1 risk · 1 boundary", "In 2 variants", "In 1 variant", "In no variant". Without effort: "No effort". **Details**: "Description (optional)" with the hint of FR-005; "Color".

**Unit**: the numbers of the section are in MH or MD, as chosen with the `EffortUnitSwitch` beside the heading, which shares its choice with the Summary.

**Chip**: "Module" with a plus icon, "No module", "New module…", "Add and assign". **Note** of a followed module: "Comes from “Payment gateway”. Change it there.", with the link "Show “Payment gateway”".

**Messages**

- After assigning a branch: "3 items below now follow “Profile picture”." with "Undo". For one: "1 item below now follows “Profile picture”."
- After the undo, when something was skipped: "2 items were changed meanwhile and stay as they are."
- After a move: "“Login page” now belongs to “Sign-in”." or "“Login page” now counts in every variant." When the move removed own modules, followed by "3 items lost their own module." or "1 item lost its own module.", with "Undo"
- After the undo of a delete: "Restored without its module, which no longer exists."
- "New module…" not assigned: "“Profile picture” was added, but not assigned." with "Try again"

**Assign several**: "Assign several"; "Press the entries that belong to the module."; "Done". **Announced**: "Login page: Sign-in", "Login page: no module", "Login page follows “User accounts”."

**Delete a module**: "Delete “Online payments”?" "5 work items, 1 risk and 1 boundary will lose this module. They stay. Those without another module will count in every variant." "This cannot be undone." For one entry: "1 work item will lose this module. It stays. Without another module, it will count in every variant." Kinds with 0 are left out.

**Delete a variant**: "Delete “Basic portal”?" "No work is deleted, only this choice of modules. This cannot be undone."

**Card**: "Shown first" with the (i) "The other sections show this variant first, because it is the first one with a module. Change the order to show another one."; "Work in every variant"; "Expected effort", "With 20 % warranty", "Risk reserve", "1 work item is not estimated" or
"8 work items are not estimated". **Empty**: "Add a variant to choose which modules it contains."

**Switch**: "Variant"; "All work". **(i)**: "Contains Meter photos and all work without a module." or "Contains all work without a module." or "Contains every module, also those that exclude each other." It ends with "All numbers on this page are of this choice.", so the notes of the Summary keep their approved words. In Boundaries, which has no numbers, it ends with "The modules it leaves out are listed below the exclusions."

**Names within a text**: the name of a variant or a module stands in a `NameLabel`, a soft background that tells it apart from the words around it. This goes for "Not in …", the totals, and the (i) of totals and of the switch. Texts that cannot have a style, such as tooltips, messages and the titles of dialogs, put the name in quotes.

**Left-out modules**: "Not in Basic portal". In Boundaries also "7 modules" or "1 module", and "Implicit exclusions from left out modules in the selected variant. Change them in Variants.", where "Variants" is a link.

**Settings**, at the explained matrix in a project with a variant: "The hours are those of all work."

**Totals** of the project in Work items and Risks: "2,141.7 MH expected in Basic portal", "280.6 MH risk reserve in Basic portal". Totals of areas look as before; their (i) note and their text for screen readers name the variant. With "All work", all stay as before.

**Not loaded**: "The variants could not be loaded, so there are no totals." with "Try again". In Boundaries: "The variants could not be loaded."

**To-do 12**: FR-034. **Export**: the detail of FR-028; empty: "Nothing here yet."; below the project name "Variant: Basic portal", in the Markdown as well. **File name**: "Test project - Basic portal - estimate - 2027-01-01".

## Tests

| File | Covers |
| --- | --- |
| `variants/*.test.ts` | The example of FR-033 and the numbers of the seed, equal to the answers of the server; modules after each move, duplicate, delete and undo; the kept estimate of a branch outside; free names; colors; an unknown choice |
| `projectVariants.test.tsx` | Both lists by mouse and keyboard; limits; taken names; ticks with a lost answer; both dialogs; a module deleted by someone else |
| `assigning.test.tsx` | Each state of the chip in the three lists; "New module…" stored, refused and while leaving; a branch with "Undo"; a move with "Undo", also when the former place is gone; the mode by mouse and keyboard, its end, and folding |
| `chosenVariant.test.tsx`, tests of the five sections | The switch and its memory; the same numbers everywhere; entries outside; left-out modules; not loaded; the chosen variant deleted |
| `projectExport.test.tsx`, `projectReport.test.tsx` | Both exports of each variant; nothing of a left-out module but itself; the new detail alone; reload; a variant that is gone |
| Existing tests of all sections | Pass **unchanged** for a project without modules (SC-004) |
| `src/test/testProject.json` | Saved anew from the seeded project, with modules, variants and the export of each variant |
