# Proposed Constitution Amendment (1.10.0 → 1.11.0)

Approved by the developer on 2026-12-30 (checkpoint C3, FR-030) and made with `/speckit-constitution`. MINOR, because it adds a rule.

## New section under "Engineering Standards", after "Project settings"

> ### Numbers
>
> - A number for a reader MUST be shown with `formatNumber` of `src/lib/numbers`, directly or through a function that knows its decimals, such as those in `effort.ts`. The language of the app decides
>   about separators, never the browser.
> - An input field for a number shows it without thousands separators, and reads typed text with `parseDecimal`. A number that is typed with thousands separators is refused, never corrected.
> - Lint reports every other way to turn a number into text. Numbers that are not for readers, such as ids and CSS values, use `plainNumber`.

## New item in "Constitution Check for every plan"

> - [ ] Numbers for readers have the shared number format; new number fields read typed text with `parseDecimal`.

## Version line

> **Version**: 1.11.0 | **Ratified**: 2026-12-17 | **Last Amended**: 2026-12-30
