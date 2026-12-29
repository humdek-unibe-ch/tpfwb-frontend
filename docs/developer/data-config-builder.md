<!--
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
-->

# Data config builder

Audience: Frontend developers.
Status: active.
Applies to: TPF Workbench Next.js frontend with `@tpfwb/shared` 0.1.3 and later.
Last verified: 2026-12-29 (opened from the tree); 2026-12-18 (preview rows, column value types).
Source of truth: `src/app/components/cms/shared/data-config-modal/` (`DataConfigModal.tsx`, `DataSourceForm.tsx`, `DataSourcePreview.tsx`, `DataFilterBuilder.tsx`), `src/hooks/useQueryPreview.ts`, `src/app/components/cms/pages/page-editor/SectionBuilders.tsx`.

A section's `data_config` is a JSON array of structured entries. The page editor opens it with the data source icon on the section's row; icon and dialog are named `Data source of <section name>`. There is no SQL filter text and no SQL editor.

## One entry

Each entry is an `IDataConfigEntry`:

| Field | Meaning |
| --- | --- |
| `scope` | Name the texts of this source are stored under. Read-only after the first save. |
| `table` | Table name from the picker (`displayName (name)` when the table has a display name). |
| `retrieve` | `first`, `last`, `all`, `all_as_array` or `JSON`. |
| `current_user` | When true, only the signed-in person's rows. |
| `all_fields` / `fields` | Every column, or a list of `{ field_name, field_holder }`. |
| `filter` | A group `{ mode: 'and' \| 'or', children }` of conditions and nested groups. Values may be `{{variables}}`. At most 15 nodes, depth 3. |
| `sort` | Ordered `{ column, direction }` keys (`asc` or `desc`). |
| `limit` | Integer 1–1000. |
| `time_range` | `last_hour`, `last_day`, `last_week`, `last_month`, `last_year`, or unset ("No limit"). |
| `map_fields` | For `JSON`: `{ field_name, field_new_name }`. |

`all`, `all_as_array` and `JSON` need a limit and at least one sort. Choosing one of those returns prefills limit 100 and sort `entry_date` descending. The Limit `NumberInput` keeps a typed number when Mantine sends a string, and writes the displayed value into the entry when the field loses focus. The client refuses a save with "A complete read needs a limit from 1 to 1000." or "A complete read needs at least one sort." A server refusal is shown at the field named by `meta.path`.

## Operators by type

The column list (`GET /admin/data/tables/{name}/columns`) sends `valueType` (`text`, `number`, `date`, `datetime`, `boolean`, `file`). The filter builder offers operators from that type: a date or datetime column offers ordered comparisons such as `is at least` and `is between`; a text column offers `contains` and not the ordered set.

## Preview

`POST /admin/data/query-preview` sends `{ table, filter, time_range, sort, limit, current_user, retrieve, route_params }`. `table` is the integer table id of the picker selection. For every `{{route.x}}` in the filter the modal asks for a sample value; those values are never saved. The modal draws the heading "Preview", any errors or warnings, and, when `rows` is a list, the first records the page would show (at most 25) in a table. An empty list says `No record matches.` When `rows` is `null` (a sample is missing or a token is known only on the page) no table is drawn. The preview does not print the filter as JSON.

## Save

`SectionBuilders` writes the array as the section's `data_config` property and leaves everything else of the section alone, also text typed in its settings and not saved. An empty array is stored as `null`. The save waits for the server so a refusal can stay on the field.

## Related

- [form-lists.md](form-lists.md) — structured list filters use the same group shape.
- Shared types: `IDataConfigEntry`, `IDataFilterGroup` in `@tpfwb/shared`.
