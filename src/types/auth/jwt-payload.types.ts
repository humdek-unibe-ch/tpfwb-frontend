/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IDisplaySettings, IUserData, IUserRole, IUserGroup, IUserActivity } from '@tpfwb/shared';

export type { IUserData, IUserRole, IUserGroup, IUserActivity };

/**
 * User data response structure from /auth/user-data endpoint.
 *
 * With the BFF migration the raw JWT is never exposed to the browser
 * (httpOnly cookies only), so the `IJwtPayload` interface previously
 * declared here is intentionally omitted.
 */
export interface IUserDataResponse {
    status: number;
    message: string;
    error: string | null;
    logged_in: boolean;
    meta: {
        version: string;
        timestamp: string;
    };
    data: IUserData;
}

/**
 * Extended user interface that includes roles and permissions from user-data endpoint
 * This replaces the JWT-based user data
 */
export interface IAuthUser {
    /** The person's public id (UUID v4). */
    id: string;
    email: string;
    name: string;
    user_name: string | null;
    blocked: boolean;
    /** Issue #29: whether the backend may send scheduled push notifications. */
    receivesNotifications: boolean;
    /** Issue #29: whether the backend may send scheduled (non-system) emails. */
    receivesEmails: boolean;
    /** ACL version mirrored from the user-data response */
    aclVersion: string | null;
    /** Access stamp mirrored from the user-data response (see `IUserData.acl_stamp`). */
    aclStamp?: string | null;
    roles: IUserRole[];
    permissions: string[];
    groups: IUserGroup[];
    /** User's preferred language ID */
    languageId: number | null;
    /** User's preferred language locale */
    languageLocale: string | null;
    /** User's preferred language name */
    languageName: string | null;
    /** User's timezone ID */
    timezoneId: number | null;
    /** User's timezone lookup code */
    timezoneLookupCode: string | null;
    /** User's timezone display value */
    timezoneLookupValue: string | null;
    /** When the account was created, UTC (ISO 8601 with Z), or null when missing. */
    createdAt: string | null;
    /** The last completed sign-in, UTC, or null when there was none. */
    lastLogin: string | null;
    /** Participant activity policy from user-data (D321). */
    activity: IUserActivity | null;
    /** How the screens look for this person: light or dark, and the admin's menu and colour (D399, D401). */
    display: IDisplaySettings;
}

/**
 * Permission constants — generated in `@tpfwb/shared` from the backend catalogue.
 *
 * `arms.read` shapes responses only (no route): without it a randomized action's arms, texts,
 * summary and seed are hidden (contracts C10, C19).
 */
export { PERMISSIONS } from '@tpfwb/shared';
