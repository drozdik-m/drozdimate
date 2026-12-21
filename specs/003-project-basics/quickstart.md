# Quickstart: Project Basics

**Feature**: [spec.md](./spec.md) | **API**: [contracts/http-api.md](./contracts/http-api.md) |
**Frontend**: [contracts/frontend.md](./contracts/frontend.md) | **Data**: [data-model.md](./data-model.md)

How to run the feature and prove it works end to end. Implementation steps are in `tasks.md`.

## 1. Prerequisites

- Everything from feature 002's quickstart (.NET SDK, Node, Docker Desktop, ports 8180 and 5173,
  Chrome, Edge or Firefox).
- The database published with the new `projects` schema, `projects.Project` and
  `projects.ProjectMember` to both **Local** and **Tests** (`db/DrozdimateDb`, `Local.publish.xml`
  and `Tests.publish.xml`). The developer publishes; the agent never does.
- `npm install` in `src/frontend` after the new packages are added (`@tanstack/react-form`, `zod`,
  `react-markdown`, `remark-gfm`).

## 2. Run

```powershell
cd src
aspire run          # or: dotnet run --project Drozdimate.AppHost
```

Sign in at <http://localhost:5173/> with the seeded accounts `user` / `user` and
`admin` / `admin` (feature 002).

## 3. Validation scenarios

| # | Steps | Expected | Covers |
| --- | --- | --- | --- |
| V1 | Sign in as `user`, who has no projects | Home shows "Projects" with an empty state and "New project" | US1-2, FR-011 |
| V2 | "New project", submit an empty name, then 101 characters | Field errors; nothing created | US1-4, FR-015 |
| V3 | "New project", name `Garden`, confirm | Lands on `/projects/<id>/description` with heading "Garden" | US1-3, FR-016, FR-017 |
| V4 | Go home | "Garden" listed | US1-1 |
| V5 | Create `alpha`, `Beta`, `gamma`; go home | Order: `alpha`, `Beta`, `gamma`, `Garden` (letter case ignored; `gam` sorts before `gar`) | US1-7, FR-009 |
| V6 | Sign out, sign in as `admin` | None of `user`'s projects listed. Opening `user`'s `/projects/<id>/description` address shows "Page not found" | US1-6, US6-2, FR-005 |
| V7 | As `user`, open "Garden"; type a long Markdown text (headings, list, table, a link, `<script>alert(1)</script>`, `![x](https://example.com/x.png)`); Save | "Description saved" toast; Save becomes disabled | US2-2, US2-4 |
| V8 | Switch to Preview | Formatted headings, list and table; no alert; the image appears as a link; no request to example.com in the network tab; the link opens in a new tab | US2-10, US2-12, US2-13, FR-025a |
| V9 | Reload the page | Same text in Write | US2-3 |
| V10 | Type more, click "Settings" | "Unsaved changes" dialog; "Stay" keeps the text; "Leave without saving" switches and drops it | US2-5, FR-034 |
| V11 | Type more, close the browser tab | Browser asks to confirm leaving | US2-5 |
| V12 | Paste 50,001 characters | Counter shows the overflow; Save refused with the limit message; text stays | US2-7, FR-023 |
| V13 | Open Garden in two tabs; save the description in tab A, then in tab B | Tab B: "Someone changed this project…", text kept, "Load latest version" offered | Edge "simultaneous edits", FR-033 |
| V14 | Settings: rename to `Garden 2027`, Save | Heading and home list show the new name | US3-2, FR-027 |
| V15 | Settings: rename to spaces only | Field error; nothing saved | US3-3 |
| V16 | Settings: "Delete project" → Cancel; again → Continue → Escape | Project still exists each time | US4-4, FR-030 |
| V17 | Delete → Continue → type `garden 2027` | "Delete project" stays disabled; typing `Garden 2027` enables it | US4-3, edge "typo" |
| V18 | Confirm deletion | Home with "Project deleted" toast; project gone; its old address shows "Page not found" | US4-5, US4-6 |
| V19 | Open `/projects/<id>/nope` | Redirected to Description | FR-018 |
| V20 | Open `/projects/not-a-guid` | "Page not found" | Edge "unknown project address" |
| V21 | `curl -i -X DELETE http://localhost:5173/api/projects/<id>` with the session cookie, without `X-CSRF` | 400 `CsrfHeaderMissing`; project kept | FR-038 |

Shared projects (US6) have no UI to add members (FR-007), so the integration tests cover them
(`ProjectListTests`, `GetProjectTests`, `DeleteProjectTests`). To try one by hand, insert a row
into `projects.ProjectMember` in the **Local** database for the second user.

## 4. Manual check

Run before calling the feature done. Record date and result in the PR description.

1. **Widths**: open home, a project's Description (Write and Preview) and Settings, and the delete
   dialog at about 360, 768 and 1280 wide.
   - The section menu is a row on top below 48rem and a left column above it.
   - Nothing overflows horizontally, including a 100-character name without spaces and a wide
     Markdown table, which scrolls inside the preview.
   (SC-006)
2. **Keyboard only**: create a project, write and save a description, switch Write / Preview with
   the arrow keys, switch sections, rename, and delete through both steps. Focus is always
   visible, and the dialogs return focus when they close. (SC-007)
3. **Screen reader** (NVDA or Narrator): the section menu announces the current section; the
   counter is announced near the limit; toasts are announced.
4. **Contrast**: run axe DevTools on home, Description (both tabs), Settings and the delete
   dialog. No failures.
5. **Long text**: paste about 20,000 characters into the description and type in the middle. The
   area does not jump, and the page has no second scrollbar from the area. (SC-002)

## 5. Automated gates

```powershell
cd src
dotnet build Drozdimate.slnx          # no new warnings
dotnet test --solution Drozdimate.slnx

cd frontend
npm run generate:api                  # regenerates schema.d.ts from the committed OpenAPI file
npm run lint
npm run build
npm run test                          # unit + storybook (a11y) projects
```
