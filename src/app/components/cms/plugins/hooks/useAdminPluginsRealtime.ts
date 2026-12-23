/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Admin plugin manager UI: listens for `plugin-state` and
 * `plugin-operation-progress` on the one live stream (D318).
 *
 * Does not open its own EventSource or call {@link subscribeSharedSse}.
 * {@link useAclEventStream} owns the stream; this hook registers through
 * {@link subscribeRealtimeEvent}.
 *
 * Mounted alongside `useAclEventStream` in `RefineWrapper` so every
 * authenticated admin session receives plugin lifecycle updates. Users
 * without `admin.plugins.manage` never get those topics on the bootstrap,
 * so no events arrive.
 */

'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { REALTIME_EVENTS } from '@tpfwb/shared';
import { useAuthStatus } from '../../../../../hooks/useUserData';
import { REACT_QUERY_CONFIG } from '../../../../../config/react-query.config';
import { setPluginSseConnected } from './plugin-sse-status';
import { subscribeRealtimeEvent } from '../../../../../utils/realtimeHost';
import { getAuthSseConnected } from '../../../../../hooks/auth-sse-status';

const ADMIN_PLUGINS_KEY = ['admin-plugins'] as const;
const ADMIN_PLUGINS_AVAILABLE_KEY = ['admin-plugins', 'available'] as const;
const ADMIN_PLUGIN_OPERATIONS_KEY = ['admin-plugin-operations'] as const;
const PLUGINS_MANIFEST_KEY = ['plugins-manifest'] as const;

export function useAdminPluginsRealtime(): void {
    const queryClient = useQueryClient();
    const router = useRouter();
    const { isAuthenticated } = useAuthStatus();

    useEffect(() => {
        if (!isAuthenticated) return undefined;

        const invalidatePluginSurfaceCaches = () => {
            void queryClient.invalidateQueries({ queryKey: ADMIN_PLUGINS_KEY });
            void queryClient.invalidateQueries({ queryKey: ADMIN_PLUGINS_AVAILABLE_KEY });
            void queryClient.invalidateQueries({ queryKey: ADMIN_PLUGIN_OPERATIONS_KEY });
            void queryClient.invalidateQueries({ queryKey: PLUGINS_MANIFEST_KEY });
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_PAGES });
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.FRONTEND_PAGES_ALL });
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_BY_KEYWORD_ALL });
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.STYLE_GROUPS });
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.LOOKUPS });
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_PLUGIN_RESOURCE_TYPES });
            router.refresh();
        };

        const invalidateOperationsOnly = () => {
            void queryClient.invalidateQueries({ queryKey: ADMIN_PLUGIN_OPERATIONS_KEY });
        };

        setPluginSseConnected(getAuthSseConnected());

        const offState = subscribeRealtimeEvent(REALTIME_EVENTS.PLUGIN_STATE, () => {
            invalidatePluginSurfaceCaches();
        });
        const offProgress = subscribeRealtimeEvent(REALTIME_EVENTS.PLUGIN_OPERATION_PROGRESS, () => {
            invalidateOperationsOnly();
        });

        return () => {
            setPluginSseConnected(false);
            offState();
            offProgress();
        };
    }, [isAuthenticated, queryClient, router]);
}
