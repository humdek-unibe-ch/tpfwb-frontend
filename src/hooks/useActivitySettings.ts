/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminActivityApi } from '../api/admin/activity.api';
import type { IActivitySettingsUpdateRequest, IAdminActivityEventsQuery } from '../shared';

export const ACTIVITY_SETTINGS_QUERY_KEY = ['admin-activity-settings'] as const;
export const ACTIVITY_EVENTS_QUERY_KEY = ['admin-activity-events'] as const;

export function useActivitySettings() {
    return useQuery({
        queryKey: ACTIVITY_SETTINGS_QUERY_KEY,
        queryFn: () => AdminActivityApi.getSettings(),
    });
}

export function useSaveActivitySettings() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (body: IActivitySettingsUpdateRequest) => AdminActivityApi.putSettings(body),
        onSuccess: (data) => {
            queryClient.setQueryData(ACTIVITY_SETTINGS_QUERY_KEY, data);
        },
    });
}

export function useActivityEvents(query: IAdminActivityEventsQuery) {
    return useQuery({
        queryKey: [...ACTIVITY_EVENTS_QUERY_KEY, query],
        queryFn: () => AdminActivityApi.listEvents(query),
    });
}
