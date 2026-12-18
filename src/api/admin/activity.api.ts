/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import type {
    IActivitySettings,
    IActivitySettingsResponse,
    IActivitySettingsUpdateRequest,
    IAdminActivityEventsData,
    IAdminActivityEventsQuery,
    IAdminActivityEventsResponse,
} from '../../shared';

export const AdminActivityApi = {
    async getSettings(): Promise<IActivitySettings> {
        const response = await permissionAwareApiClient.get<IActivitySettingsResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_ACTIVITY_SETTINGS_GET,
        );
        return response.data.data;
    },

    async putSettings(body: IActivitySettingsUpdateRequest): Promise<IActivitySettings> {
        const response = await permissionAwareApiClient.put<IActivitySettingsResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_ACTIVITY_SETTINGS_PUT,
            body,
        );
        return response.data.data;
    },

    async listEvents(query: IAdminActivityEventsQuery = {}): Promise<IAdminActivityEventsData> {
        const params: Record<string, string> = {};
        if (query.user_id != null) params.user_id = String(query.user_id);
        if (query.group_id != null) params.group_id = String(query.group_id);
        if (query.page_id != null) params.page_id = String(query.page_id);
        if (query.kind) params.kind = query.kind;
        if (query.from) params.from = query.from;
        if (query.to) params.to = query.to;
        if (query.client_type) params.client_type = query.client_type;
        if (query.include_test != null) params.include_test = String(query.include_test);
        if (query.page != null) params.page = String(query.page);
        if (query.page_size != null) params.page_size = String(query.page_size);

        const response = await permissionAwareApiClient.get<IAdminActivityEventsResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_ACTIVITY_EVENTS_LIST,
            { params },
        );
        return response.data.data;
    },

    /** Absolute path through the BFF proxy for a CSV download with the current filters. */
    exportUrl(query: IAdminActivityEventsQuery = {}): string {
        const params = new URLSearchParams();
        if (query.user_id != null) params.set('user_id', String(query.user_id));
        if (query.group_id != null) params.set('group_id', String(query.group_id));
        if (query.page_id != null) params.set('page_id', String(query.page_id));
        if (query.kind) params.set('kind', query.kind);
        if (query.from) params.set('from', query.from);
        if (query.to) params.set('to', query.to);
        if (query.client_type) params.set('client_type', query.client_type);
        if (query.include_test != null) params.set('include_test', String(query.include_test));
        const route = typeof API_CONFIG.ENDPOINTS.ADMIN_ACTIVITY_EVENTS_EXPORT.route === 'string'
            ? API_CONFIG.ENDPOINTS.ADMIN_ACTIVITY_EVENTS_EXPORT.route
            : '/admin/activity/export';
        const qs = params.toString();
        return `/api${route}${qs ? `?${qs}` : ''}`;
    },
};
