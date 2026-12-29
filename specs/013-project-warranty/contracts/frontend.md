# Frontend: Project Warranty

**Feature**: [../spec.md](../spec.md) | **API**: [http-api.md](./http-api.md)

All paths are below `src/frontend/src/features/projects`.

## Components

| Component | State | Notes |
| --- | --- | --- |
| `NumberField`, `Prose`, `Button`, `AlertDialog`, `Toast` | Exist | Unchanged |
| `SaveProblemMessage`, `LoadLatestDialog` | Changed | New subject `warranty`, wording below |
| `WarrantyForm` | **New** | Stories below; reviewed at checkpoint C1 |

### `WarrantyForm`

| Property | Meaning |
| --- | --- |
| `warranty: Warranty` | `{ percent, version }`, read at the first render only |
| `onSave(warranty)` | Stores it with the version it was edited from; resolves with the stored one |
| `onLoadLatest()` | Fetches the one stored now |
| `onDirtyChange(dirty)` | Tells the page about unsaved changes |

From top to bottom: the text of FR-004, the field "Warranty" with the suffix `%`, a problem if there is one, and "Save", which screen readers read as
"Save warranty".

- The field is a `NumberField` with `locale="cs"`, `min` 0 and `max` 100 ([R-05](../research.md#r-05-the-field-and-the-decimal-comma)). A comment gives the
  reason for the locale.
- The field takes only the width it needs. No `px`.
- "Save" is disabled while nothing is changed, and once the project is gone. It stays focusable.

**Stories**: `Default`, `Changed`, `Invalid`, `Saving`, `Failed`, `ChangedBySomeoneElse`, `PhoneWidth`.

## Wording

| Place | Text |
| --- | --- |
| Heading of the part | Warranty |
| Text above the field | FR-004, word for word |
| Message after saving | Warranty saved |
| Empty, outside the limits or decimal | The warranty must be a whole number from 0 to 100. |
| Changed by someone else | Someone changed the warranty after you opened it, so your change was not saved. It is still in the form. |
| Before loading the latest version | This replaces the number in this form with the warranty as saved now. |
| Any other failed save | The warranty could not be saved. Try again. |
| Latest version cannot be loaded | The latest warranty could not be loaded. Try again. |

## Other changes

| File | Change |
| --- | --- |
| `api/types.ts` | `Warranty`; `Project` has `warranty: Warranty` instead of the two fields of the answer; `toProject` builds it |
| `api/errors.ts` | `isWarrantyChanged` |
| `api/useUpdateWarranty.ts` | New, like `useUpdateEstimationSettings` |
| `api/index.ts` | Exports |
| `limits.ts` | `warrantyMin`, `warrantyMax` |
| `schemas.ts` | `warrantyMessage`, `warrantyFormSchema`; the field is `null` while empty |
| `pages/ProjectSettingsPage.tsx` | The part between "Risks" and "Delete project"; its unsaved changes join the one guard of the page |

No note links to the part, so it gets no address of its own.

## Tests

| File | Covers |
| --- | --- |
| `schemas.test.ts` | 0, 20, 100; empty, -1, 101, 2.5 |
| `api/types.test.ts` | The answer becomes a plain number with its version |
| `components/WarrantyForm.test.tsx` | Starting state; save with the version, and the next save with the new one; "2,5" and "2.5" refused with the typed value kept; empty, -1, 101; outdated change and loading the latest; refusal at the field; failed save; the text of FR-004 |
| `projectSettings.test.tsx` | Order of the parts; saving through the API; typed values of the other forms stay; one question when three forms are changed; an outdated change; work items show the same numbers afterwards |

- "2,5" is only a real test in an English locale. The default of the machine decides otherwise, and the developer's is Czech. The form test therefore runs with
  an English default locale, so that it fails without `locale="cs"`.
- `test/msw.ts` gets the default warranty as the API sends it. The fixtures of projects in the test files that use `defaultEstimationModel` spread it.
