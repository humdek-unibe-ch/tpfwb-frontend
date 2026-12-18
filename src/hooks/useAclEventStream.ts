/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Subscribes to the one BFF Server-Sent Events stream (`/api/auth/events`)
 * for the current browser (D318).
 *
 * The BFF route is a thin proxy that fetches a Mercure subscriber JWT from
 * Symfony and pipes every granted topic back as same-origin SSE. One
 * connection carries all six {@link REALTIME_EVENTS}: `changed`,
 * `impersonation-status`, `system-update`, `plugin-state`,
 * `plugin-operation-progress` and `plugin`.
 *
 * ## One connection per BROWSER, not per tab
 *
 * The actual `EventSource` is owned by {@link subscribeSharedSse}: across all
 * tabs of the browser exactly ONE leader tab holds the network connection and
 * fans every event out to the others over a `BroadcastChannel`. See
 * `src/utils/shared-sse.ts`.
 *
 * ## Events handled
 *
 *   - **`topics`** — internal grant list from the BFF (not a Mercure event);
 *     feeds {@link setGrantedRealtimeTopics} for `IHostRealtime`.
 *   - **`impersonation-status`** — drives the impersonation store.
 *   - **`system-update`** — invalidates System Maintenance queries.
 *   - **`changed`** — tag map in `sync-tags.utils.ts` (includes `activity`);
 *     also handed to {@link dispatchRealtimeEvent} for `IHostRealtime` listeners.
 *   - **`plugin-state` / `plugin-operation-progress` / `plugin`** — handed to
 *     {@link dispatchRealtimeEvent} for the admin plugins hook and plugins.
 *
 * Visitors without a session subscribe too: the stream then carries the public
 * notices only. Mount once at the root of the client tree (`ClientProviders`).
 */

'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { REALTIME_EVENTS, parseSyncMessageJson, SYNC_EVENT_NAME } from '@tpfwb/shared';
import { AuthApi } from '../api/auth.api';
import { useAuthStatus } from './useUserData';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import { useImpersonationStore } from '../app/store/impersonation.store';
import { ROUTES } from '../config/routes.config';
import { setAuthSseConnected } from './auth-sse-status';
import { reconnectSharedSse, subscribeSharedSse } from '../utils/shared-sse';
import {
    handleSyncMessage,
    reconcileAfterReopen,
    refetchInvalidatedQueries,
} from '../utils/sync-tags.utils';
import { withRedirectTo } from '../utils/login-redirect.utils';
import {
    dispatchRealtimeEvent,
    setGrantedRealtimeTopics,
} from '../utils/realtimeHost';

/** React Query keys for the system-update views fed by the `system-update` SSE event. */
const SYSTEM_UPDATE_STATUS_KEY = ['systemUpdateStatus'] as const;
const SYSTEM_VERSION_KEY = ['systemVersion'] as const;
const SYSTEM_HEALTH_KEY = ['systemHealth'] as const;

interface ImpersonationStatusPayload {
    active: boolean;
    targetEmail?: string;
    targetUserId?: number;
    adminUserId?: number;
    expiresAt?: number | string;
    expiresIn?: number;
}

function parseImpersonationStatus(raw: string): ImpersonationStatusPayload | null {
    try {
        const data = JSON.parse(raw) as unknown;
        if (typeof data !== 'object' || data === null) return null;
        const { active } = data as { active?: unknown };
        if (typeof active !== 'boolean') return null;
        return data as ImpersonationStatusPayload;
    } catch {
        return null;
    }
}

function parseJsonUnknown(raw: string): unknown {
    try {
        return JSON.parse(raw) as unknown;
    } catch {
        return raw;
    }
}

const SSE_ENDPOINT = '/api/auth/events';

/** The six realtime events plus the BFF grant frame. */
const STREAM_EVENTS = [
    REALTIME_EVENTS.CHANGED,
    REALTIME_EVENTS.SYSTEM_UPDATE,
    REALTIME_EVENTS.IMPERSONATION_STATUS,
    REALTIME_EVENTS.PLUGIN_STATE,
    REALTIME_EVENTS.PLUGIN_OPERATION_PROGRESS,
    REALTIME_EVENTS.PLUGIN,
    'topics',
] as const;

/** The `acl` notice means the topic list of this subscription is out of date: reconnect to renew it (C4). */
function isAclNotice(type: string, data: string): boolean {
    return type === SYNC_EVENT_NAME && (parseSyncMessageJson(data)?.tags.includes('acl') ?? false);
}

function shouldRedirectToLogin(pathname: string): boolean {
    if (!pathname.startsWith('/admin')) return false;
    if (pathname.startsWith(ROUTES.LOGIN)) return false;
    if (pathname.startsWith(ROUTES.NO_ACCESS)) return false;
    return true;
}

export function useAclEventStream(): void {
    const queryClient = useQueryClient();
    const { isAuthenticated, user } = useAuthStatus();
    const router = useRouter();
    const identity = user?.id ?? null;
    const previousIdentity = useRef(identity);

    useEffect(() => {
        let checkingAuth = false;
        const pendingNotices = new Set<() => void>();

        const invalidateSystemUpdate = () => {
            void queryClient.invalidateQueries({ queryKey: SYSTEM_UPDATE_STATUS_KEY });
            void queryClient.invalidateQueries({ queryKey: SYSTEM_VERSION_KEY });
            void queryClient.invalidateQueries({ queryKey: SYSTEM_HEALTH_KEY });
        };

        const handleExpiredSession = async (): Promise<boolean> => {
            if (checkingAuth) return false;
            checkingAuth = true;
            try {
                const res = await AuthApi.probeUserDataSession();

                if (res.status !== 401) {
                    return false;
                }

                queryClient.removeQueries({
                    queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.USER_DATA,
                });

                const currentPath = window.location.pathname + window.location.search;
                if (shouldRedirectToLogin(window.location.pathname)) {
                    router.replace(withRedirectTo(ROUTES.LOGIN, currentPath));
                }
                return true;
            } catch {
                return false;
            } finally {
                checkingAuth = false;
            }
        };

        const handleImpersonation = (raw: string) => {
            const payload = parseImpersonationStatus(raw);
            if (payload === null) return;

            const store = useImpersonationStore.getState();
            if (payload.active) {
                if (typeof payload.targetEmail !== 'string') return;
                store.setActive({
                    targetEmail: payload.targetEmail,
                    expiresInSec:
                        typeof payload.expiresIn === 'number' ? payload.expiresIn : undefined,
                });
            } else {
                store.clear();
            }
        };

        const unsubscribe = subscribeSharedSse({
            endpoint: SSE_ENDPOINT,
            events: STREAM_EVENTS,
            reconnectWhen: isAclNotice,
            onEvent: (type, data) => {
                if (type === 'topics') {
                    try {
                        const parsed = JSON.parse(data) as unknown;
                        if (Array.isArray(parsed) && parsed.every((t) => typeof t === 'string')) {
                            setGrantedRealtimeTopics(parsed);
                        }
                    } catch {
                        /* ignore malformed grant frame */
                    }
                    return;
                }
                if (type === SYNC_EVENT_NAME) {
                    const message = parseSyncMessageJson(data);
                    if (message !== null) {
                        dispatchRealtimeEvent(REALTIME_EVENTS.CHANGED, message);
                        const cancel = handleSyncMessage(queryClient, message.tags, () => {
                            pendingNotices.delete(cancel);
                        });
                        pendingNotices.add(cancel);
                    }
                    return;
                }
                if (type === REALTIME_EVENTS.IMPERSONATION_STATUS) {
                    handleImpersonation(data);
                    return;
                }
                if (type === REALTIME_EVENTS.SYSTEM_UPDATE) {
                    invalidateSystemUpdate();
                    return;
                }
                if (
                    type === REALTIME_EVENTS.PLUGIN_STATE
                    || type === REALTIME_EVENTS.PLUGIN_OPERATION_PROGRESS
                    || type === REALTIME_EVENTS.PLUGIN
                ) {
                    dispatchRealtimeEvent(type, parseJsonUnknown(data));
                }
            },
            onStatus: (connected) => setAuthSseConnected(connected),
            onReopen: () => {
                invalidateSystemUpdate();
                reconcileAfterReopen(queryClient);
                if (isAuthenticated) {
                    void queryClient.invalidateQueries({
                        queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.USER_DATA,
                    });
                }
            },
            onResume: () => {
                invalidateSystemUpdate();
                refetchInvalidatedQueries(queryClient);
            },
            onLeaderClosed: isAuthenticated ? handleExpiredSession : () => false,
            onSessionExpired: () => {
                if (isAuthenticated) void handleExpiredSession();
            },
        });

        return () => {
            for (const cancel of pendingNotices) cancel();
            pendingNotices.clear();
            setAuthSseConnected(false);
            unsubscribe();
        };
    }, [isAuthenticated, queryClient, router]);

    useEffect(() => {
        if (previousIdentity.current === identity) return;
        previousIdentity.current = identity;
        reconnectSharedSse(SSE_ENDPOINT);
    }, [identity]);
}
