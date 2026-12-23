/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import type { IRevisionHistoryData, IRevisionHistoryResponse } from '../../shared';
import type { TRevisionHistoryKind } from '../../types/common/revision-history.types';
import { isSingleRecordHistoryKind, parseDataColumnHistoryId } from '../../utils/revision-history.utils';

/**
 * One history route per kind of the journal. Most take the record's id; a menu takes its key; the menu settings,
 * the global values and the system texts are one record each and take nothing.
 */
const HISTORY_ENDPOINTS = {
    group: API_CONFIG.ENDPOINTS.ADMIN_GROUPS_HISTORY,
    role: API_CONFIG.ENDPOINTS.ADMIN_ROLES_HISTORY,
    asset: API_CONFIG.ENDPOINTS.ADMIN_ASSETS_HISTORY,
    page_access: API_CONFIG.ENDPOINTS.ADMIN_PAGES_ACCESS_HISTORY,
    membership: API_CONFIG.ENDPOINTS.ADMIN_USERS_MEMBERSHIPS_HISTORY,
    action: API_CONFIG.ENDPOINTS.ADMIN_ACTIONS_HISTORY,
    navigation_item: API_CONFIG.ENDPOINTS.ADMIN_NAVIGATION_MENU_ITEM_HISTORY,
    navigation_menu: API_CONFIG.ENDPOINTS.ADMIN_NAVIGATION_MENU_HISTORY,
    navigation_settings: API_CONFIG.ENDPOINTS.ADMIN_NAVIGATION_SETTINGS_HISTORY,
    global_values: API_CONFIG.ENDPOINTS.ADMIN_TEXTS_GLOBAL_HISTORY,
    system_texts: API_CONFIG.ENDPOINTS.ADMIN_TEXTS_SYSTEM_HISTORY,
    language: API_CONFIG.ENDPOINTS.ADMIN_LANGUAGES_HISTORY,
    cms_app: API_CONFIG.ENDPOINTS.ADMIN_CMS_APPS_HISTORY,
    user: API_CONFIG.ENDPOINTS.ADMIN_USERS_HISTORY,
    data_table: API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_HISTORY,
    data_column: API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_COLUMN_HISTORY,
    settings_page: API_CONFIG.ENDPOINTS.ADMIN_PAGES_SETTINGS_HISTORY,
    asset_folder: API_CONFIG.ENDPOINTS.ADMIN_ASSET_FOLDERS_HISTORY,
    plugin_settings: API_CONFIG.ENDPOINTS.ADMIN_PLUGIN_SETTINGS_HISTORY,
    scheduler_settings: API_CONFIG.ENDPOINTS.ADMIN_SCHEDULED_JOBS_RUNNER_SETTINGS_HISTORY,
    activity_settings: API_CONFIG.ENDPOINTS.ADMIN_ACTIVITY_SETTINGS_HISTORY,
    registration_code: API_CONFIG.ENDPOINTS.ADMIN_REGISTRATION_CODES_HISTORY,
    firebase_app: API_CONFIG.ENDPOINTS.ADMIN_PUSH_APPS_HISTORY,
} satisfies Record<TRevisionHistoryKind, unknown>;

/**
 * The revision history of one item of the journal (contract C2): newest first, with who changed
 * it, when, through which door and how many parts changed. The same list for a group, a role, an
 * asset, the access of a page, the memberships of a user, an action, a menu item, a menu, the menu
 * settings, the global values and the system texts; the content of a version is not part of a header.
 *
 * `id` is the record's id, a menu's key, or null for a kind that is one record.
 * The server reads `page_size` on every one of these routes (some reference pages say `pageSize`).
 */
export const AdminRevisionHistoryApi = {
    async list(kind: TRevisionHistoryKind, id: number | string | null, page = 1, pageSize = 20): Promise<IRevisionHistoryData> {
        const config = { params: { page, page_size: pageSize } };
        const endpoint = HISTORY_ENDPOINTS[kind];
        const column = kind === 'data_column' ? parseDataColumnHistoryId(id) : null;
        const response = isSingleRecordHistoryKind(kind) || id === null
            ? await permissionAwareApiClient.get<IRevisionHistoryResponse>(endpoint, config)
            : column
                ? await permissionAwareApiClient.get<IRevisionHistoryResponse>(endpoint, column.tableId, column.columnId, config)
                : await permissionAwareApiClient.get<IRevisionHistoryResponse>(endpoint, id, config);
        return response.data.data;
    },
};
