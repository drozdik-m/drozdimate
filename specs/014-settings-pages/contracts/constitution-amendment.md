# Proposed Constitution Amendment (1.9.0 → 1.10.0)

To be approved by the developer at checkpoint C2 (FR-014), then made with `/speckit-constitution`. MINOR, because it adds a rule.

## New section under "Engineering Standards", after "Breadcrumbs"

> ### Project settings
>
> - A setting of a project MUST stand on the settings page of its topic, or on a new one. The entry of a page in `settingsPages` gives it its heading, its menu entry, its
>   crumb and its card on the Settings overview.
> - A settings page MUST offer "Use default", or "Use defaults" when it has several settings. The action fills in the values of a new project, stores nothing before
>   "Save", and is unavailable while the fields already hold them.
> - The defaults stand in the server's `*Limits` and are repeated in the feature's `limits.ts`.
> - Values without a default, such as the project name, and pages for reading only are exempt from "Use default".

## New item in "Constitution Check for every plan"

> - [ ] Every new project setting has a settings page with "Use default"; the plan names the page and the default.

## Version line

> **Version**: 1.10.0 | **Ratified**: 2026-12-17 | **Last Amended**: *date of approval*
