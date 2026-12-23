/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import type {
    ICreateFirebaseAppRequest,
    IFirebaseApp,
    IFirebaseAppDeletedResponse,
    IFirebaseAppResponse,
    IFirebaseAppsResponse,
    IUpdateFirebaseAppRequest,
} from '../../shared';

export const AdminPushApi = {
    async list(): Promise<IFirebaseApp[]> {
        const response = await permissionAwareApiClient.get<IFirebaseAppsResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_PUSH_APPS_LIST,
        );
        return response.data.data.apps;
    },

    async create(body: ICreateFirebaseAppRequest): Promise<IFirebaseApp> {
        const response = await permissionAwareApiClient.post<IFirebaseAppResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_PUSH_APPS_CREATE,
            body,
        );
        return response.data.data;
    },

    async update(id: number, body: IUpdateFirebaseAppRequest): Promise<IFirebaseApp> {
        const response = await permissionAwareApiClient.put<IFirebaseAppResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_PUSH_APPS_UPDATE,
            body,
            id,
        );
        return response.data.data;
    },

    async remove(id: number): Promise<void> {
        await permissionAwareApiClient.delete<IFirebaseAppDeletedResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_PUSH_APPS_DELETE,
            id,
        );
    },

    async restore(id: number): Promise<IFirebaseApp> {
        const response = await permissionAwareApiClient.post<IFirebaseAppResponse>(
            API_CONFIG.ENDPOINTS.ADMIN_PUSH_APPS_RESTORE,
            {},
            id,
        );
        return response.data.data;
    },
};
