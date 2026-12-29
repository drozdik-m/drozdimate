# Feature Specification: Project Warranty

**Feature Branch**: `013-project-warranty`

**Created**: 2026-12-29

**Status**: Draft

**Input**: User description: "We will do what we call in czech "Garance projektu", which is by default 20 %. I guess in english we would call that Project guarantee
(offer via question better names first). In project settings, you can set this percentage number. Its a simple new column at Project. Currently no uses, will be
used in project summary and final estimation formulas."

## Clarifications

### Session 2026-12-29

- Q: What is "Garance projektu" called in English? → A: Warranty. "Contingency" was chosen first and replaced on the
  same day, after planning.
- Q: Do projects that exist already get 20 %? → A: No. The database has no defaults, and existing data is not migrated.

## Terms Used in This Spec

- **Project**, **member**, **Settings**: as defined in feature 003. **Estimation settings**: feature 008. **Risk reserve**: feature 012.
- **Warranty** (Czech: "garance projektu"): a percentage of a project, kept for fixing defects free of charge after delivery. Each project has one.
- The warranty is not the risk reserve. The reserve is calculated in MH from listed risks that may happen during the project. The warranty is a percentage that
  a member sets, and it covers work after delivery.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are members of a project who will turn its estimate into a final number.

### User Story 1 - Set the warranty of a project (Priority: P1)

A member has promised this client a longer warranty than usual. In the project's Settings they raise the warranty from 20 % to 30 %. Other projects keep theirs.

**Why this priority**: It is the whole feature. The project summary and the final estimate need this number later.

**Independent Test**: Create a project, open its Settings and see 20 %. Change it to 30, save, reload, and see 30 %. Another project still shows 20 %, and every
number in Work items and Risks is the same as before.

**Acceptance Scenarios**:

1. **Given** a new project, **When** a member opens its Settings, **Then** a "Warranty" part between "Risks" and "Delete project" shows 20 %.
2. **Given** that part, **When** it is shown, **Then** a short text says what the warranty is for and how it differs from the risk reserve.
3. **Given** a changed percentage, **When** the member saves, **Then** it is stored, a message confirms it as for the name, and other projects do not change.
4. **Given** an empty field, a value below 0 or above 100, a decimal number or a text, **When** the member saves, **Then** nothing is stored and the field says
   what is allowed.
5. **Given** an unsaved change, **When** the member switches section or leaves the project, **Then** they are warned as in feature 003.
6. **Given** a warranty that another member changed since the page was opened, **When** the member saves, **Then** the save is refused, the typed value stays,
   and the member can load the current one.

---

### Edge Cases

- **0 %**: allowed. Nothing is kept for fixing defects after delivery.
- **100 %**: allowed, and the highest value.
- **Unsaved changes in several parts of Settings**: saving one part keeps what is typed in the others. Leaving the page asks once.
- **Failed save** (lost connection, ended session, project deleted by someone else): the typed value stays, and a message says what happened, as for the
  estimation settings.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every project MUST have a warranty, a whole percentage from 0 to 100. New projects MUST start with 20 %.
- **FR-002**: A value that is missing, outside the limits or not a whole number MUST be refused without storing anything, and the message MUST name what is allowed.
- **FR-003**: Settings MUST contain a "Warranty" part between "Risks" and "Delete project", with one field that shows the percent sign, and its own "Save".
- **FR-004**: The part MUST show this text:

  > Extra effort for fixing defects free of charge after delivery, as a percentage on top of the estimate. The usual value is 20 %.
  >
  > What may go wrong during the project belongs in Risks, which has its own reserve.

- **FR-005**: The warranty MUST NOT change any number shown today: estimates, expected efforts, ranges, impacts of risks and the risk reserve.
- **FR-006**: Saving the warranty MUST NOT conflict with a change of anything else in the project. A save based on an outdated warranty MUST be refused, as
  in User Story 1 (scenario 6).
- **FR-007**: Only members of the project MAY see and change its warranty, under the same access rules as the estimation settings (feature 008, FR-007).
- **FR-008**: Unsaved changes, failed saves, ended sessions, confirmations, and keyboard, touch and screen reader use MUST follow the rules for the estimation
  settings (feature 008).
- **FR-009**: The limits, the default and the refusal of outdated changes MUST have unit tests.
- **FR-010**: Reading and changing the warranty MUST have integration tests for success, both limits, invalid values, an outdated change, a missing project, a
  person who is not signed in, and a person who is not a member.
- **FR-011**: The frontend MUST have automated tests for the default, saving, each kind of invalid value, an outdated change, a failed save, and the warning about
  unsaved changes.
- **FR-012**: The workshop stories of the new form MUST show it unchanged, changed, invalid, saving, failed and outdated, at desktop and phone width. The developer
  MUST approve them before Settings uses the form.

### Key Entities

- **Project** (existing, feature 003): gains a warranty in whole percent.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member who has Settings open changes the warranty in under 15 seconds.
- **SC-002**: 100 % of projects have a warranty, and it is 20 % until a member changes it.
- **SC-003**: In 100 % of tested cases, a change of the warranty leaves every other number of the project, and every other project, the same.
- **SC-004**: In 100 % of tested cases, an invalid value is not stored and the member sees what is allowed.
- **SC-005**: In 100 % of tested cases, a non-member cannot see or change the warranty.
- **SC-006**: In every tested failure, the typed value is still on the screen.

## Assumptions

- **Limits of 0 to 100 in whole percent**: the request names only the default. The limits are those of the target share of an area (feature 004).
- **A part of its own in Settings**: the "Estimation" part says that its numbers only control how wide ranges are. That is not true for the warranty.
- **No "Use default" action**: the text names the usual value, and there is only one field to fill in.
- **What the percentage is taken from is still open**: for example, whether the risk reserve is included. The feature that first uses the warranty decides it and
  updates the text of FR-004.
- **Who may change it**: every member, as with everything else in a project.
- **No history**: earlier values are not kept.
- **Database**: the project gains one value. The developer publishes the change, per the constitution. Existing local
  projects are deleted first; their data is not migrated.
- **Saved at the same instant as another change of the project**: one of them can be refused, as feature 008 accepts for its settings. The typed value stays.
- **Changes to feature 006**: none. The "Test Project" has the default of 20 %.
- **Changes to feature 008**: Settings gains one more part with its own "Save".
- **Dependencies**: project Settings and the unsaved-changes handling (feature 003), the form of the estimation settings as a model (feature 008).
- **Out of scope**: using the warranty in any calculation, the project summary, the final estimate, showing the warranty outside Settings, setting it while
  creating a project, a different warranty per area, and the warranty in the context for AI.
