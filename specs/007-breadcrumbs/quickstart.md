# Quickstart: Breadcrumbs

How to check the finished feature. Commands run in `src/frontend`.

## Automated

```bash
npm run lint
npm run build
npm run test
```

All pass. No server test is affected.

## Component review (checkpoint C1)

```bash
npm run storybook
```

Open **Components/Breadcrumbs** and go through the [stories](./contracts/frontend.md#stories). Drag the preview
narrower: parent texts disappear together, then the current text is cut. Widening brings them back. Judge the icons. **Layout/AppShell** shows
the breadcrumbs above a page.

## In the application

Start the Aspire AppHost and sign in as an administrator. In Administration, run the "Test Project" seed.

| # | Do | Expect |
| --- | --- | --- |
| 1 | Open the projects home | "Projects", not a link |
| 2 | Open Administration | "Projects > Administration"; "Projects" leads home |
| 3 | Open each section of the test project | "Projects > Test project > *section*", with the menu's icon |
| 4 | In Areas, choose "Test project" | Description opens |
| 5 | Type in Description, then choose "Test project" | Description stays with the text, no question |
| 6 | Then choose "Projects" | "Leave without saving?" |
| 7 | Rename the project in Settings to a name of 100 characters | Heading and crumb change together |
| 8 | Repeat 1 to 3 at widths of 320, 360, 768 and 1280 points | One line, no sideways scrolling |
| 9 | At 360 points, tap each icon on a touch device or in touch emulation | Its page opens with one tap; the target measures at least 44 by 44 points |
| 10 | Use only the keyboard | Parents reachable with visible focus; a shortened crumb shows its text |
| 11 | Open an unknown address, and a project with an unknown id | "Page not found" without breadcrumbs |
| 12 | Open a project. In the browser's tools, override the answer of `GET /api/projects/{id}/areas` with status 500, then open Areas | The error appears inside the project; breadcrumbs and menu stay. Without the override, "Try again" works |
| 13 | Compare the heading's position on a project page with the previous version | Not lower; on the projects home at most 40 points lower |

## The rule for future pages

Remove `staticData` from one route in `routes.tsx`:

- `npm run build` fails and points at that route.
- `npm run test:unit` fails and names it.

Put it back afterwards.
