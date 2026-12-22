# Frontend Contract: Administration Seeds

**Feature**: [../spec.md](../spec.md) | **API**: [http-api.md](./http-api.md)

## Page `/admin`

```text
← All projects
Administration                      h1
42 people have signed in so far.    existing figures
Seeds                               h2
Seeds create sample data for testing. They only add data.
┌──────────────────────────────┐
│ Test Project              h3 │
│ description                  │
│ [Seed Test Project]          │
└──────────────────────────────┘
```

- The route and its role guard do not change.
- "Seeds" has its own `SectionBoundary` and does not wait for the figures.
- Cards form a grid: one column on narrow screens, more where they fit.

## Components

| Component | Status | Notes |
| --- | --- | --- |
| `components/ui/BackLink` | New, extracted from `ProjectLayout` | `href`, `render` (router link), `children`. Arrow hidden from assistive technology. Story, test |
| `features/admin/components/SeedCard` | New | `Card`, `Button` and the dialog. Story, test |
| `Card`, `Button`, `AlertDialog`, `Toast`, `SectionBoundary` | Reused unchanged | |

`ProjectLayout` uses `BackLink` afterwards; it looks and works as before.

### `SeedCard`

| Prop | Meaning |
| --- | --- |
| `name` | "Test Project": the heading, and "Seed Test Project" on the button |
| `description` | What the seed creates; shown on the card and in the dialog |
| `onSeed` | `() => Promise<void>`; the dialog closes when it resolves |

The card owns the dialog: closed, asking, running, failed.

| State | Dialog |
| --- | --- |
| Asking | Title "Seed Test Project?", the description, "Cancel" and "Seed" |
| Running | "Seed" shows progress; "Cancel" is disabled, Escape does nothing |
| Failed | Stays open with the message in an `alert`; "Seed" tries again |

Closing returns the focus to the card's button, also after success. Opening again shows no old error. A live region
announces that the seed is running; the `alert` announces a failure and the toast a success (FR-023).

Stories: default, long description, dialog open, running, failed, and two sample seeds side by side (FR-004).

## Texts

| Place | Text |
| --- | --- |
| Card description | "Creates a project called "Test project" with a description, areas and over 100 work items covering the situations the project pages handle. You become its only member. Each run creates another project." |
| Success toast | "Test project created", action "Open project", 10 seconds |
| Refused or failed by the server | "The seed failed and nothing was created. Try again." |
| Result unknown | "The server did not answer, so the project may exist already. Check your projects before you try again." |

The result is known only when the error is an `ApiError` with a `title`, which comes from the server's problem
details. A network failure and a proxy's own error page have none: a reverse proxy answers 502 or 504, the Vite
proxy a plain 500. `isServerAnswer` in `lib/api/errors.ts` holds this rule for the card and the mutation ([R-05](../research.md#r-05-repeats-and-lost-answers)).

## Data

`features/admin/api/useSeedTestProject.ts`, a mutation for `POST /api/admin/seeds/test-project`:

- **Success**: store the answer under `projectKeys.detail(id)` and invalidate `projectKeys.list()`, as
  `useCreateProject` does.
- **Result unknown**: invalidate the list too, because the project may exist.
- **403**: invalidate `adminSummaryQuery`; the page then shows "No permission"
  ([R-06](../research.md#r-06-access)).

"Open project" goes to `/projects/$projectId`. `schema.d.ts` is regenerated, never edited.

## Tests

`features/admin/admin.test.tsx`, with MSW, through the route tree:

- the back link leads to the project list;
- the button opens the dialog and sends nothing; "Cancel" and Escape send nothing and return the focus;
- the back link is there while the figures load and after they fail;
- "Seed" sends one request; while it runs, a second click, "Cancel" and Escape have no effect;
- success closes the dialog, shows the toast, and "Open project" opens the project;
- after success, the project list shows the new project without a reload, also when it was loaded before;
- a 500 with problem details, a 500 without them and a network failure keep the dialog open with the right message; another try succeeds;
- a 403 shows "No permission";
- the section shows when the figures fail.

`SeedCard` and `BackLink` have their own component tests. The existing `ProjectLayout` tests stay green.
