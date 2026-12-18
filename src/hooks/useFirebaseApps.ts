/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminPushApi } from '../api/admin/push.api';
import type { ICreateFirebaseAppRequest, IFirebaseApp, IUpdateFirebaseAppRequest } from '../shared';

export const FIREBASE_APPS_QUERY_KEY = ['admin-push-apps'] as const;

export function useFirebaseApps() {
    return useQuery({
        queryKey: FIREBASE_APPS_QUERY_KEY,
        queryFn: () => AdminPushApi.list(),
    });
}

export function useCreateFirebaseApp() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (body: ICreateFirebaseAppRequest) => AdminPushApi.create(body),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: FIREBASE_APPS_QUERY_KEY });
        },
    });
}

export function useUpdateFirebaseApp() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, body }: { id: number; body: IUpdateFirebaseAppRequest }) =>
            AdminPushApi.update(id, body),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: FIREBASE_APPS_QUERY_KEY });
        },
    });
}

export function useDeleteFirebaseApp() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: number) => AdminPushApi.remove(id),
        onSuccess: (_data, id) => {
            queryClient.setQueryData<IFirebaseApp[]>(FIREBASE_APPS_QUERY_KEY, (prev) =>
                (prev ?? []).filter((app) => app.id !== id),
            );
        },
    });
}

export function useRestoreFirebaseApp() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: number) => AdminPushApi.restore(id),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: FIREBASE_APPS_QUERY_KEY });
        },
    });
}
