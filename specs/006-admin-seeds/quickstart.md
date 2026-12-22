# Quickstart: Administration Seeds

**Feature**: [spec.md](./spec.md) | **API**: [contracts/http-api.md](./contracts/http-api.md) |
**Frontend**: [contracts/frontend.md](./contracts/frontend.md)

## 1. Prerequisites

- Feature 005 finished and its database published to **Local** and **Tests**. This feature changes no schema.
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
| S1 | Projects → "Administration" → "← All projects" | Back on the project list | US3 |
| S2 | Administration → "Seed Test Project" → "Cancel"; again with Escape | Nothing created, focus on the button | US1-2, 3 |
| S3 | "Seed Test Project" → "Seed" → "Open project" in the message | The project opens; under 30 seconds and at most 5 clicks from the project list | US1-4 to 6, SC-001 |
| S4 | Description → Preview | Every kind of formatting is rendered; the text reads as a real project | US2-1 |
| S5 | Areas | 12 areas, "Shares total 100 %" | US2-2 |
| S6 | Work items, with the table of FR-017 at hand | All 24 situations; `<b>` and `<script>` appear as text | US2-3, SC-003 |
| S7 | Move, duplicate, delete and undo some items | As in any project | US2-4 |
| S8 | Run the seed again | A second "Test project"; the first keeps the changes of S7 | US1-7 |
| S9 | Stop the server, choose "Seed" | Under Aspire the dialog shows progress, because Aspire's proxy holds the request; it ends with success once the server starts again. When the connection is refused, as without Aspire, the dialog stays open and says the result is unknown; after a start, "Seed" works | US1-8 |
| S10 | Sign in as `user` / `user`, open `/admin` | "No permission" | FR-011 |

Compare the seeded texts once with [seed-content.md](./seed-content.md) after the implementation.

## 4. Manual check

1. **Widths** 360, 768 and 1280: no sideways scroll, the dialog fits.
2. **Keyboard only** through S1 to S3, including the message.
3. **Duration**: the seed answers within 3 seconds (SC-002). Measured on 2026-12-22 on the developer's desktop: 49 to 69 ms in six runs.
4. **Screen reader**: the dialog, the running seed, a failure and the success message are announced (FR-023).

## 5. Automated gates

As in [feature 004](../004-project-areas/quickstart.md#5-automated-gates).
