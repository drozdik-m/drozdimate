# Quickstart: Project Warranty

**Feature**: [spec.md](./spec.md) | **API**: [contracts/http-api.md](./contracts/http-api.md) | **Frontend**: [contracts/frontend.md](./contracts/frontend.md)

## 1. Prerequisites

- Docker Desktop runs.
- The developer has published the Local and Tests databases (checkpoint P1). Local projects are deleted
  first, because the new columns have no default.
- No new packages.

## 2. Run

```powershell
cd src
aspire run
```

Sign in at <http://localhost:5173/> as `admin` / `admin`.

## 3. Validation scenarios

| # | Steps | Expected | Covers |
| --- | --- | --- | --- |
| G1 | Create a project, open Settings | "Warranty" between "Risks" and "Delete project", with its text and 20 %; "Save" is disabled | US1-1, US1-2 |
| G2 | Seed the "Test Project", open its Settings | 20 %; it can be changed | FR-001 |
| G3 | Note the numbers of Work items and Risks in a seeded project. Type 30, save, reload | "Warranty saved"; 30 % after the reload; all noted numbers and other projects are the same | US1-3, SC-003 |
| G4 | Save 0, then 100 | Both are stored | Edge cases |
| G5 | Try an empty field, -1, 101, `2.5` and `2,5`, once with the browser set to English and once to Czech | Each is refused at the field and says what is allowed; nothing is stored | US1-4, SC-004 |
| G6 | Change the name, the correlation and the warranty; save only the warranty; go to Work items | The other two stay typed; the page asks once | US1-5, edge cases |
| G7 | Open Settings in two tabs. Save 30 in A, then 40 in B; "Load latest version" | B is refused and keeps 40; then it shows 30 | US1-6 |
| G8 | Open two tabs. Rename the project in A, save the warranty in B | Both are stored | FR-006 |
| G9 | Stop the server, save | A message; the typed value stays | SC-006 |

## 4. Manual check

1. **Widths** 360 and 1280: nothing scrolls sideways.
2. **Keyboard**: arrow keys change the number by 1, Enter saves, the focus stays visible.
3. **Screen reader**: the field is read with its unit, and "Save" as "Save warranty".
4. **axe** on Settings.

## 5. Automated gates

As in [feature 004](../004-project-areas/quickstart.md#5-automated-gates).
