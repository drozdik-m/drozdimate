# Research: Project Warranty

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

Checked against the code of 2026-12-29, after the command pipelines were introduced (`9f3d687`).

## R-01 Noticing outdated changes

**Decision**: the warranty gets a version of its own, `WarrantyConcurrencyToken`, which works as `EstimationConcurrencyToken` does. The developer chose
this on 2026-12-29.

**Rationale**: the domain refuses a save with another version than the current one (FR-006). A change of the name or the estimation settings leaves the version
alone, so it is no conflict. Every part of a project that is edited by itself works this way already.

**Alternatives considered**:

- Sending the percentage the member started from, and comparing that. It needs one column instead of two. The developer preferred the known pattern.
- No check. The last save would win, against User Story 1 (scenario 6).
- A fourth number in `EstimationSettings`. Saving the warranty would then conflict with a change of the ranges, against FR-006.

## R-02 Two saves at the same moment

**Decision**: register the command with the existing `projectChange` pipeline, like the estimation settings.

**Rationale**: EF Core compares all versions of the project row on every save, so a rename at the same moment also makes the save fail. `projectChange` starts
over, and the domain then tells whether the warranty itself changed. After three lost attempts the answer is 409 `ProjectBusy`. The rename has no retry and
can be refused instead, as the spec accepts.

**Alternatives considered**: the `rename` pipeline, which refuses at once. It would report conflicts that are none.

## R-03 Shape in the API

**Decision**: `ProjectModel` gains `warranty` (whole number) and `warrantyVersion`. The request is `{ warranty, version }`.

**Rationale**: a single number needs no model of its own. `ProjectWorkItemModel` has `estimate` and `estimateVersion` side by side in the same way. The field of
the request, the domain property and the key of the error message have the same name, so the form can show a refusal at its field.

**Alternatives considered**: a nested model as for `estimation`, which holds three numbers. Here it would wrap one.

## R-04 Existing projects

**Decision**: both columns are `NOT NULL` without a default, and there is no data migration. Local projects are deleted before the publish. The developer chose
this at checkpoint P1 on 2026-12-29, as for features [008](../008-pert-estimates/research.md#r-18-publishing-to-databases-with-projects) and 012.

**Rationale**: the domain gives every new project 20 %. A default in the database would repeat that number in a second place.

**Alternatives considered**: `DEFAULT 20` and `DEFAULT NEWID()`, which would keep existing projects. This was the plan until P1.

## R-05 The field and the decimal comma

**Decision**: use the existing `NumberField` with the suffix `%`, and pass `locale="cs"` to it in this form.

**Rationale**: the field was tried on 2026-12-29 with typed texts:

| Typed | Browser language Czech | Browser language English | English with `locale="cs"` |
| --- | --- | --- | --- |
| `2.5` | 2.5, refused | 2.5, refused | 2.5, refused |
| `2,5` | 2.5, refused | **25, stored** | 2.5, refused |
| `30 %` | 30 | 30 | 30 |
| `abc` | empty, refused | empty, refused | empty, refused |
| `-5`, `101` | refused | refused | refused |

In an English browser the comma separates thousands, so "2,5" silently becomes a valid 25. That breaks FR-002. With the Czech locale, both a comma and a point
start decimals in every browser. Whole numbers look the same, because the field does not group digits.

The column for `locale="cs"` was measured with that property set. The property has the last word over the language of the browser.

**Alternatives considered**:

- `TextField` with the parser of the estimation settings. It reads commas correctly, but has no percent sign (FR-003) and no steps.
- Setting the locale inside `NumberField`. That would also correct the shares of areas, which have the same flaw today. It changes feature 004, so it is a
  [suggestion to the developer](./plan.md#findings-outside-this-feature), not a part of this plan.

## R-06 Form

**Decision**: a new `WarrantyForm`, built like `EstimationSettingsForm`: values and actions come in as properties, the page connects them to the API.

**Rationale**: stories and tests need no server. Starting values come from the first render, from the form's own saves and from "Load latest version" only, so
saving another part of Settings never replaces typed text. The styles of `ProjectForm.module.scss`, `SaveProblemMessage` and `LoadLatestDialog` are reused; the
last two get the wording of a new subject.

**Alternatives considered**: one general "settings form" for both. They share too little: three fields with guidance and defaults against one field.
