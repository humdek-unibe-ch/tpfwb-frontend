/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
# API Endpoints Reference

Audience: Developers and integrators.
Status: active.
Applies to: TPF Workbench Next.js frontend with `@tpfwb/shared` 0.1.12.
Last verified: 2026-12-29 (`test_users`, `hidden_test_users`, users stats, export and import); 2026-12-28 (`PUT /auth/user/display-settings`; `display` on user-data); 2026-12-24 (the save after a lost answer sends version 1, F810); 2026-12-22 (data exports take `spreadsheet_safe` and `without_names`; the files zip takes `record_ids` or `scope=all`); 2026-12-22 (`submission_key` on form submit; `repeated`; `409 record_exists`); 2026-12-19 (`can_edit` on the page answer; `created_at` and `last_login` on user-data); 2026-12-18 (activity settings history, preview rows, column `valueType`).
Source of truth: Controllers, JSON schemas, route definitions, and exported types in this repository.

> **Routing.** All endpoints are reached by the browser through the
> Next.js BFF proxy at `/api/*`, which forwards to Symfony at
> `/cms-api/v1/*`. The Symfony paths are listed below for reference;
> never call them directly from the browser. See
> [`docs/developer/ssr-bff-architecture.md`](../developer/ssr-bff-architecture.md)
> for the full lifecycle.

## Authentication Endpoints

| Method | Endpoint (Symfony)        | BFF route (browser-facing)              | Description                                            |
|--------|---------------------------|-----------------------------------------|--------------------------------------------------------|
| POST   | `/auth/login`             | `/api/auth/login`                       | User login with credentials. BFF sets `tpfwb_auth` + `tpfwb_refresh` httpOnly cookies; tokens are scrubbed from the response body. The login answer's `user.id` is the person's public id (UUID v4). `GET /auth/user-data` `id` is the same public id. `created_at` is when the account was created (UTC, ISO 8601 with `Z`); `last_login` is the last completed sign-in in the same form, or `null` when there was none. Both are read fresh, not cached. |
| POST   | `/auth/two-factor-verify` | `/api/auth/two-factor-verify`           | Verify 2FA. Body `{ challenge, code }`. The challenge is the opaque UUID from the login answer (`sessionStorage` `tpfwb.2fa.challenge`, query `?challenge=`). |
| POST   | `/auth/reset-password`    | `/api/auth/reset-password`              | Set a new password. Body `{ token, password }`. The page is `/reset/{token}` (token only). |
| GET    | `/validate/{token}`       | `/api/validate/{token}`                 | Read a validation token. The page is `/validate/{token}` (token only). |
| POST   | `/validate/{token}/complete` | `/api/validate/{token}/complete`     | Finish validation with a password and the remaining form. |
| POST   | `/auth/refresh-token`     | `/api/auth/refresh` (proxy-only)        | Silent refresh — invoked by `src/proxy.ts` and the BFF retry loop, never by the browser directly. |
| POST   | `/auth/set-language`      | `/api/auth/set-language`                | Update language preference. New tokens (if returned in body) are converted to cookies by `rotateCookiesFromBodyIfPresent()`. |
| PUT    | `/auth/user/display-settings` | `/api/auth/user/display-settings`   | How the screens look for the signed-in person. Body: at least one of `color_scheme` (`light`, `dark`, `auto`) and `admin` (any of `layout` `rail`/`one`/`two`, `accent` `ink`/`indigo`/`teal`, `menu_collapsed`, `shade_branch`); what is not sent stays. Answers the full user data, whose `display` holds the settings (`color_scheme` is `null` for a person who never chose). 400 for any other body, 401 for a guest, 403 `display_settings_while_impersonating`. |
| POST   | `/auth/logout`            | `/api/auth/logout`                      | User logout (clears `tpfwb_auth` + `tpfwb_refresh`).         |
| GET    | _(Mercure hub, dynamic)_  | `/api/auth/events` _(SSE)_              | Browser opens one `EventSource` to this BFF route (D318). It reads `tpfwb_auth` (none: a visitor, public topic only), asks Symfony for Mercure discovery (`bootstrap.topics`; personal topics name the person by public id), may emit a first SSE `topics` frame with the granted topic strings, then pipes the upstream `text/event-stream`. `useAclEventStream` handles every `REALTIME_EVENTS` name; `changed` with `acl` invalidates `['user-data']` and cascades; tag `activity` refreshes user data and the open page ([live-sync.md](../developer/live-sync.md)). |

## Page Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/pages/{keyword}` | Get public page content. `GET /pages/by-keyword/{keyword}` and `GET /pages/resolve` carry `can_edit` on `page`: whether this caller may edit the page in the admin (`admin.page.update` plus the update grant; `false` for a guest). |
| GET | `/admin/pages` | Get all admin pages |
| POST | `/admin/pages` | Create new page |
| PUT | `/admin/pages/{keyword}` | Update page |
| DELETE | `/admin/pages/{keyword}` | Delete page |

## Section Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/pages/{keyword}/sections` | Get page sections |
| POST | `/admin/pages/{keyword}/sections` | Create page section |
| PUT | `/admin/sections/{id}` | Update section |
| DELETE | `/admin/sections/{id}` | Delete section |
| POST | `/admin/pages/{keyword}/sections/{parentId}/sections/create` | Create child section |

## User Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/users` | The people one may see: `page`, `pageSize`, `search`, `status`, `id_groups`, `id_roles`, `test_users` (`hide`, `show`, `only`; the server's default is `show`), `sort`, `sortDirection`. Answers `users`, `pagination` and `hidden_test_users` (with `hide`: how many test participants the same search and filters would also find); each user carries `is_system`. |
| GET | `/admin/users/stats` | The five counts of the tiles; takes only `test_users`. |
| GET | `/admin/users/export` | The list as CSV; the same search and filters, `test_users` included. |
| POST | `/admin/users/import` | Import people from a CSV (`file`). Answers `imported`, `skipped` and `errors` (`row`, `message`). |
| POST | `/admin/users` | Create user |
| PUT | `/admin/users/{id}` | Update user |
| DELETE | `/admin/users/{id}` | Delete user |
| POST | `/admin/users/{id}/block` | Block/unblock user |

## Group & Permission Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/groups` | Get all groups |
| POST | `/admin/groups` | Create group |
| PUT | `/admin/groups/{id}` | Update group |
| GET | `/admin/groups/{id}/acls` | Get group ACLs |
| PUT | `/admin/groups/{id}/acls` | Update group ACLs |

## Registration Codes

Invitation codes required for user registration when the `register` style has `open_registration = '0'`. Each code is bound to a group; once consumed during registration the new user is added to that group. Managed under **User Management → Registration Codes** in the admin navbar.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/admin/registration-codes`          | List registration codes (paginated). Supports `search`, `id_groups`, `status` (`available` \| `used`), `sort` (`created_at` \| `consumed_at`), `sortDirection`, `page`, `pageSize`. Response includes `codes`, `pagination`, and a `config` object (`{ generate_min, generate_max }`) that drives the generate form bounds — do not hardcode these on the frontend. |
| POST   | `/admin/registration-codes/generate` | Bulk-generate registration codes. Body: `{ count: number, id_groups: number }`. `count` must be within `config.generate_min`–`config.generate_max`. Code length (8 chars, alphanumeric) is fixed server-side. Returns 422 with a human-readable `error` string when the table capacity would be exceeded or `count` is out of range. |
| GET    | `/admin/registration-codes/export`   | Export all matching codes as CSV. Accepts the same filters as the list endpoint (`search`, `id_groups`, `status`) but returns all rows without pagination. Response is `text/csv`. |

Permissions: `admin.registration_code.read`, `admin.registration_code.create`.

## Data Browser

Browse and manage form-submission data per table under **Data Management** in the admin navbar. Tables are created implicitly by the backend (a form section is created, or data is first written) — there is no create endpoint. Frontend reads tables by name and drives all delete/export from `DataAdminPage` + `SingleDataTable`.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/admin/data/tables` | List data tables the current user can access. |
| GET    | `/admin/data` | Get one page of rows for a table. Query: `table_name` (required), `user_id`, `exclude_deleted`, `language_id`, `include_test`, `include_excluded`, `page` (default 1), `page_size` (default 25, 1–100), `sort` (default `record_id`), `direction` (`asc` or `desc`, default `desc`), optional `filter` (JSON group `{ mode, children }`), optional `q` (2–100 characters, case-insensitive substring over the first 20 live columns by `field_key`; combines with `filter`; `400 request_invalid` outside the length). Answer includes `pagination: { page, page_size, total }`. Admin record ids stay integers. |
| POST   | `/admin/data/query-preview` | Preview a data-config read. Body: `{ table, filter, time_range, sort, limit, current_user, retrieve?, route_params? }` (`table` is the integer table id). Answer includes `rows`: the first records the page would read, at most 25, or `null` when a value is missing. |
| GET    | `/admin/data/tables/{name}/columns` | List columns for a table. Each column includes `valueType` (`text`, `number`, `date`, `datetime`, `boolean`, `file`). |
| GET    | `/admin/data/tables/{name}/column-names` | List column names only. |
| DELETE | `/admin/data/records/{recordId}` | Delete one row. **Requires** `?table_name=<name>`. |
| DELETE | `/admin/data/tables/{name}/columns` | Delete columns. Body: `{ columns: string[] }`. |
| DELETE | `/admin/data/tables/{name}` | Delete an entire table. |
| GET    | `/admin/data/tables/{name}/export` | Export one table. Query: `format` (`csv` \| `xlsx` \| `json`), plus `user_id`, `language_id`, `exclude_deleted`, `include_test`, `include_excluded`, `spreadsheet_safe` (CSV only) and `without_names`. **Returns a raw blob**, **not** the standard envelope. |
| POST   | `/admin/data/tables/bulk-export` | Export several tables as a single ZIP. Body: `{ table_names: string[], format, user_id?, language_id?, exclude_deleted?, include_test?, include_excluded?, spreadsheet_safe?, without_names? }`. **Returns an `application/zip` blob**, not the envelope. |
| GET    | `/admin/data/tables/{name}/files` | Files of the shown records (`record_ids=1,2,3`) or of every matching record (`scope=all`, optional `user_id`, `include_test`, `include_excluded`). **Returns a zip blob**. |

Permissions: `admin.data.read`, `admin.data.delete`, `admin.data.delete_columns`. Export endpoints reuse `admin.data.read`.

> **Blob contract:** the two export endpoints (and `/admin/registration-codes/export`) are the data endpoints that bypass the Symfony `{status,message,data,...}` envelope. The browser reads them with axios `responseType: 'blob'` and triggers the download via `downloadBlobFile()` in `src/utils/export-import.utils.ts`. Do not try to unwrap `response.data.data` for these.

## Forms

The browser posts through the BFF. `FormStyle` sends one `submission_key` (UUID v4, lower case) per opened form, as a JSON field or a multipart text part. The same key after a lost answer is the same submit: the answer carries `repeated: true` and the stored `record_id` and `version`. If the person changed values after that lost answer, the client then `PUT`s `/forms/update` with `expected_version` 1, the version a create writes, not the `version` of the repeat's answer. When someone else changed the record in between, the server answers `409` with `reason` `stale_version`: their change is kept, and the form shows the conflict and keeps the typed values. A create of a one-record `form-record` that already has the owner's record answers `409` with `error` `record_exists` and `data` `{ reason, record_id, version }`; the form keeps the typed values and the next save is an update. `409 submission_in_progress` and a missing answer keep the same key.

| Method | Endpoint (Symfony) | Description |
| --- | --- | --- |
| POST | `/forms/submit` | Create a record. Optional `submission_key`. Success `data` includes `repeated`. |
| PUT | `/forms/update` | Change a record. Body names `update_based_on.record_id` and `expected_version`. |
| DELETE | `/forms/delete` | Delete a record. |

## Entry Lists and Data Views

Core 0.1.44 and later. Used by the `entry-form-list` and `data-view` styles; the server decides access per request (page, section, ownership, table grant), so the BFF routes need no route permission. Writes go through the ordinary form endpoints (`POST /forms/submit`, `PUT /forms/update` with `update_based_on.record_id` and `expected_version`, `DELETE /forms/delete`). Contract: backend `docs/reference/api/22-form-lists.md`; helpers and types: `@tpfwb/shared` `API_ENDPOINTS.LISTS`, `formListState`, `formListErrors`.

| Method | Endpoint (Symfony) | Description |
| --- | --- | --- |
| GET | `/lists/{section_id}/state` | The list for the URL state (`<key>.page`, `.q`, `.sort`, `.f.<id>`, `.record`, `.mode`), plus `page_id` and `language_id`. A refusal carries a stable `data.reason` (`login_required`, `operation_disabled`, `invalid_list_parameter`, ...) the list explains (`getFormListFailure`). |
| POST | `/lists/{section_id}/records/{record}/actions/{action}` | Runs one configured quick action on one record. |
| GET | `/lists/{section_id}/records/{record}/history` | Saved versions of a record (paged). |
| GET | `/lists/{section_id}/records/{record}/versions/{version}` | One saved version. |
| GET | `/lists/{section_id}/records/{record}/compare` | Field by field difference of two versions. |
| POST | `/lists/{section_id}/records/{record}/restore` | Restores an older version as a new one; `422 restore_blocked` names what blocks it. |
| GET | `/lists/{section_id}/records/{record}/versions/{version}/files/{field_key}` | Downloads a file an earlier version held (opened as a link, not fetched as JSON). |

A stale update, delete, quick action or restore answers `409`; the envelope's `data` is `{ reason: 'stale_version', record_id, expected_version, current_version }` (`getFormStaleVersion`).

## Actions, Jobs, History and Restore (core 0.2.0)

Added with the December-2026 revision wave. The exact permission of each route is in `API_CONFIG.ENDPOINTS` (`src/config/api.config.ts`), which `src/config/__tests__/api-route-contract.test.ts` checks against the backend route export. Contract: backend `docs/reference/api/14-admin-actions.md`.

| Method | Endpoint (Symfony) | Description |
| --- | --- | --- |
| PUT / DELETE | `/admin/actions/{id}` | Update or delete (mark deleted) an action. A queued-jobs question answers `409 queued_jobs_decision_required` (resend `queued_jobs`: `keep`, `cancel`, `apply_text`; delete takes `keep` or `cancel`); a change of the allocation of a randomized action answers `409 randomization_locked` (resend `randomization_change: "confirm"`). |
| POST | `/admin/actions/{id}/pause`, `/resume` | Resume with overdue queued jobs answers `409 overdue_decision_required` (resend `overdue: send` or `skip`). |
| POST | `/admin/actions/{id}/dry-run` | The outcome tree for a user or a record; writes nothing. |
| GET | `/admin/actions/{id}/history`, `/compare`, `/trigger-logs` | Version history, comparison and the trigger log; `403 arms_hidden` without `admin.action.arms.read`. |
| POST | `/admin/{kind}/{id}/restore` | Restores a mark-deleted page, asset, asset folder, group, role, CMS app, action, data table or column (`/admin/data/tables/{id}/columns/{column}/restore`); `409 name_taken` carries `data {code, kind, name}`. List routes take `?deleted=only\|include` for holders of the delete right. |
| POST | `/admin/data/tables/{id}/erase` | Erases the content of a table; `confirm_name` must equal the table name (`400 confirm_name_mismatch`). |
| POST | `/admin/data/tables/{id}/records/{record}/exclude`, `/include` | Excludes a record from analysis (reason required) or includes it again. |
| GET | `/admin/{groups\|roles\|assets}/{id}/history`, `/admin/pages/{id}/access-history`, `/admin/users/{id}/memberships/history` | The revision journal of one item (`page`, `page_size`). |
| GET | `/admin/users/{id}/timeline` | The participant timeline (`from`, `to`, `kinds`, `cursor`, `limit`). |
| POST | `/admin/users/{id}/test-clock` | Moves the clock of a test participant (`advance` or `reset`). |
| POST | `/admin/scheduled-jobs/{id}/resolve-delivery` | Closes a job whose delivery is unknown: `sent` or `resend` (`409 job_redacted` for `resend` of a redacted job). |
| GET / POST | `/admin/attention`, `/admin/attention/{id}/resolve` | The Needs attention list and its open count; resolving needs a note. |
| GET | `/users/managed` | The participants the caller manages (`form.on_behalf`); feeds the on-behalf picker. |

## Asset Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/assets` | Get all assets |
| POST | `/admin/assets/upload` | Upload asset |
| DELETE | `/admin/assets/{id}` | Delete asset |

## AI / Section Generation

| Method | Endpoint                                     | Description |
|--------|----------------------------------------------|-------------|
| GET    | `/admin/ai/section-prompt-template`          | Returns the master prompt template (markdown, `Content-Type: text/markdown`) used by the "Copy AI prompt" button in the import-sections UI. The frontend sends `Accept: text/markdown` to opt into the markdown body. Mapped from `API_CONFIG.ENDPOINTS.ADMIN_AI_SECTION_PROMPT_TEMPLATE`. |
| POST   | `/admin/pages/{keyword}/sections/import`     | Import sections under a page from a JSON payload produced by the export flow. 422 responses are decomposed by `parseImportValidationErrors()` so the UI can highlight per-section / per-field problems. |
| POST   | `/admin/sections/{id}/sections/import`       | Import sections as children of an existing section. Same payload + error decomposition as the page-level variant. |

## Participant activity

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/activity/settings/history` | History of the participant-activity settings. Permission `admin.activity.read`. Query `page`, `page_size`. Same answer shape as the other history routes. |
| GET | `/admin/activity/events` | Activity log. Pagination uses `pageSize`, `totalCount`, `totalPages`, `hasNext`, `hasPrevious`. |

## Lookup Data

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/lookups` | Get all lookup data |
| GET | `/languages` | Get available languages |
| GET | `/frontend/css-classes` | Get available CSS classes |
| GET | `/frontend/groups-options` | Get groups for select fields |

## Cache Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/cache` | Get cache status |
| POST | `/admin/cache/clear` | Clear cache |
| POST | `/admin/cache/refresh` | Refresh cache |

---

**[Back to Main Guide](../archive/comprehensive-frontend-guide.md)**
