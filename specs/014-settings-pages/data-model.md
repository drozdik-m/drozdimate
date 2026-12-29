# Data Model: Settings Pages

**Feature**: [spec.md](./spec.md)

Nothing new is stored. The domain, the database and the HTTP API stay as they are, so there is no publish checkpoint and no `contracts/http-api.md`.

## Server

`ProjectLimits.WarrantyDefault = 20`, equal to `Warranty.Default` ([R-09](./research.md#r-09-use-default-of-the-warranty)). It is a constant for clients and not part of
an answer.

## Frontend

### Settings page (`settingsPages`)

A fixed list in the code, in the order of the submenu.

| Field | Meaning |
| --- | --- |
| `path` | Last part of the address |
| `icon` | Used in the submenu, the breadcrumbs and the card |
| `text` | Name: submenu, crumb, card and heading of the page |
| `description` | Text of the card (FR-010) |

### Submenu state

Kept for each submenu as long as the project stays open, as in feature 009 (FR-019).

| Event | Submenu |
| --- | --- |
| The project is opened on a page of the section | unfolded |
| The project is opened elsewhere | folded |
| The member enters the section or opens an entry | unfolds |
| The member chooses the section link, also on the overview | unfolds |
| The member uses the arrow | changes, the page stays |
| The member goes to another section | stays |

### Warranty field

| Field holds | "Use default" | "Save" |
| --- | --- | --- |
| 20, stored 20 | unavailable | unavailable |
| 20, stored another number | unavailable | available |
| Another number, empty or invalid | available | as in feature 013 |
