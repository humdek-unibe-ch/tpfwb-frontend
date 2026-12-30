/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
export interface IUserBasic {
  id: number;
  email: string;
  name: string | null;
  user_name: string | null;
  last_login: string | null;
  /** Registration time, ISO 8601 UTC (D314). */
  created_at?: string | null;
  /** Activation time, ISO 8601 UTC; null until validation completes. */
  activated_at?: string | null;
  public_id?: string;
  status: string;
  blocked: boolean;
  /** Built-in system account; protected from delete / system-flag changes. */
  is_system: boolean;
  receives_notifications: boolean;
  receives_emails: boolean;
  code: string | null;
  validation_code: string | null;
  groups: string;
  roles: string;
  user_activity: number;
  user_type_code: string;
  user_type: string;
  /** Test participant (contract C11); records stay out of exports unless include_test=1. */
  is_test?: boolean;
  /** Seconds the test clock runs ahead; 0 for non-test users. */
  test_clock_offset_seconds?: number;
}

export interface IUserGroup {
  id: number;
  name: string;
  description: string | null;
}

export interface IUserRole {
  id: number;
  name: string;
  description: string | null;
  is_superuser: boolean;
}

export interface IUserDetails {
  id: number;
  email: string;
  name: string | null;
  user_name: string | null;
  code: string | null;
  validation_code: string | null;
  id_languages: number | null;
  id_userTypes: number | null;
  blocked: boolean;
  /** Built-in system account; protected from delete / system-flag changes. */
  is_system: boolean;
  receives_notifications: boolean;
  receives_emails: boolean;
  status: string;
  groups: IUserGroup[];
  roles: IUserRole[];
  created_at: string;
  updated_at: string;
  is_test?: boolean;
  test_clock_offset_seconds?: number;
}

interface IUsersPagination {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface IUsersListResponse {
  users: IUserBasic[];
  pagination: IUsersPagination;
  /** With `test_users: 'hide'`: how many test participants the same search and filters would also find; else 0. */
  hidden_test_users: number;
}

/** Whether a list holds test participants; the server's default is `show`. */
export type TTestUsersFilter = 'hide' | 'show' | 'only';

/**
 * Status filter values. `all` is the UI default and is not sent to the API.
 *
 * These are the only values the backend accepts — anything else is a 400.
 * `blocked` is the `blocked` boolean, not a `userStatus` code; the schema has
 * no auth-lockout state, so blocking is the only lockout mechanism.
 */
export type TUserStatusFilter = 'all' | 'active' | 'invited' | 'imported' | 'blocked';

export interface IUsersListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  /** Omitted when 'all'. */
  status?: Exclude<TUserStatusFilter, 'all'>;
  /** Filter to members of this group. Omitted when no group is selected. */
  id_groups?: number;
  /** Filter to holders of this role. */
  id_roles?: number;
  test_users?: TTestUsersFilter;
  sort?: 'id' | 'email' | 'name' | 'user_name' | 'last_login' | 'created_at' | 'activated_at' | 'blocked' | 'status' | 'user_type';
  sortDirection?: 'asc' | 'desc';
}

/**
 * Counts for the Users page stat tiles.
 *
 * Scoped to the users the calling admin can see — the same visibility rules as
 * the list, so `total` always equals the unfiltered list's
 * `pagination.totalCount` for that admin. They ignore the active
 * search/status/group filters and follow only `test_users`.
 *
 * These are five independent counts, NOT a breakdown that sums to `total`.
 * Do not present them as parts of a whole (stacked bar, % of total).
 */
export interface IUsersStats {
  total: number;
  active: number;
  invited: number;
  imported: number;
  blocked: number;
}

/** Per-user outcome of a bulk operation, so partial failures can be reported. */
export interface IBulkOperationResult {
  succeeded: number[];
  failed: { id: number; reason: string }[];
}

/**
 * Outcome of a clean-user-data erasure.
 *
 * `removed` counts rows per entity. Entities the backend deliberately KEEPS
 * (e.g. the `DataAccessAudit` security trail) are ABSENT from the map rather
 * than reported as `0` — an absent key means "not in scope", where a `0` would
 * wrongly read as "there were none". Keys are therefore optional and the map is
 * treated as additive: a new backend key needs no frontend change.
 */
/** Counts per entity from POST .../clean-data; every key is present on success (schema). */
export type TCleanUserDataRemovedKey =
  | 'scheduled_job_recipients'
  | 'scheduled_jobs'
  | 'scheduled_jobs_redacted'
  | 'scheduled_jobs_cancelled'
  | 'action_trigger_logs'
  | 'action_assignments'
  | 'attention_items'
  | 'revisions'
  | 'revision_changes'
  | 'revision_values'
  | 'data_cells'
  | 'data_rows'
  | 'user_navigation_state'
  | 'api_request_logs'
  | 'form_files';

export type TCleanUserDataDetachedKey = 'transactions' | 'data_access_audits' | 'revision_actor_links';

export interface ICleanUserDataResult {
  cleaned: boolean;
  removed?: Partial<Record<TCleanUserDataRemovedKey, number>> & Record<string, number | undefined>;
  detached?: Partial<Record<TCleanUserDataDetachedKey, number>>;
}

/**
 * Outcome of a CSV import. `errors` is row-addressed so the admin can fix the
 * source file rather than guessing which line was rejected.
 */
export interface IUsersImportResult {
  imported: number;
  skipped: number;
  errors: { row: number; message: string }[];
}
