# Proposed Constitution Amendment (1.5.0 → 1.6.0)

To be approved by the developer at checkpoint C2 (FR-019). MINOR, because it adds a rule.

## New section under "Engineering Standards", after "Responsive design"

> ### Breadcrumbs
>
> - Every page of the signed-in application MUST have breadcrumbs. Its route declares its own crumb (icon and text) in
>   `staticData.breadcrumb`; parent crumbs follow from the route tree.
> - The application shell shows the breadcrumbs. Pages MUST NOT render their own, nor a separate back link above the
>   heading. Ways out of an error, such as "Go to your projects", are not affected.
> - `'none'` is for pages outside the application, such as sign-in errors. `'inherited'` is for index routes and
>   redirects. A new `'none'` needs the user's approval.

## New item in "Constitution Check for every plan"

> - [ ] Every new page declares its breadcrumb; the plan lists text, icon and parent.

## Version line

> **Version**: 1.6.0 | **Ratified**: 2026-12-17 | **Last Amended**: *date of approval*
