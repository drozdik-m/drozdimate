# Data Model: Breadcrumbs

No stored data. The feature adds one definition to the frontend's routes.

## RouteBreadcrumb (crumb of a route)

| Field | Meaning | Rules |
| --- | --- | --- |
| `icon` | Icon component | Required |
| `text` | Fixed text, or a component that shows a name from data | Required |
| `opens` | Child address to open instead of the route's own | Optional; the project crumb uses `description` |

A route that has no crumb says so explicitly:

| Value | Meaning | Allowed for |
| --- | --- | --- |
| `'inherited'` | Adds no crumb; the parents' crumbs apply | Index routes and routes that only redirect |
| `'none'` | Outside the application's pages; no breadcrumbs | The root and "sign-in failed" |

## Routes

| Route | Value | Text | Icon |
| --- | --- | --- | --- |
| root | `'none'` | | |
| `/sign-in-failed` | `'none'` | | |
| `_authenticated` (`/`) | crumb | Projects | `Folders` |
| `/` home | `'inherited'` | | |
| `/admin` | crumb | Administration | `ShieldCheck` |
| `/projects/$projectId` | crumb, opens `description` | *project name* | `Folder` |
| project index | `'inherited'` | | |
| `description` | crumb | Description | `FileText` |
| `areas` | crumb | Areas | `Layers` |
| `work-items` | crumb | Work items | `ListTree` |
| `settings` | crumb | Settings | `Settings` |
| project, unknown section | `'inherited'` | | |

The section menu and the section crumbs read icon and text from the same place (`features/projects/sections.ts`).
