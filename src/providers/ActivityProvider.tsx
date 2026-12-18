/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

/**
 * Starts the activity session for this tab: one `session_id`, the queue
 * flushed every 30 s and when the tab is hidden (`pagehide` with keepalive).
 *
 * The session is created in an effect (needs `sessionStorage`). Child effects
 * that call `showPage` would otherwise run first and see a null session, then
 * never retry — so we publish readiness through `useSyncExternalStore` for
 * those callers (avoids setState-in-effect).
 */
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { pagePromptFromSearch } from '@tpfwb/shared/plugin-sdk';
import { sendActivity, sendActivityKeepalive } from '../api/activity.api';
import { useAuthUser } from '../hooks/useUserData';
import { ACTIVITY_FLUSH_MS } from '../utils/activity/activityQueue';
import {
    createActivitySession,
    getActivitySession,
    setActivitySession,
    type TActivitySession,
} from '../utils/activity/activitySession';

interface IActivityProviderProps {
    children: ReactNode;
}

const readyListeners = new Set<() => void>();
let sessionReady = false;

function subscribeReady(listener: () => void): () => void {
    readyListeners.add(listener);
    return () => {
        readyListeners.delete(listener);
    };
}

function getReadySnapshot(): boolean {
    return sessionReady;
}

function getServerReadySnapshot(): boolean {
    return false;
}

function setSessionReady(next: boolean): void {
    if (sessionReady === next) {
        return;
    }
    sessionReady = next;
    for (const listener of readyListeners) {
        listener();
    }
}

/** True once this tab's activity session exists (after mount). */
export function useActivitySessionReady(): boolean {
    return useSyncExternalStore(subscribeReady, getReadySnapshot, getServerReadySnapshot);
}

function newId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `00000000-0000-4000-8000-${String(Date.now()).padStart(12, '0').slice(-12)}`;
}

function ensureSession(): TActivitySession {
    const existing = getActivitySession();
    if (existing) {
        return existing;
    }
    const storage = typeof sessionStorage !== 'undefined' ? sessionStorage : ({
        getItem: () => null,
        setItem: () => undefined,
        removeItem: () => undefined,
    } as unknown as Storage);
    const session = createActivitySession({
        sessionId: newId(),
        now: () => Date.now(),
        newId,
        storage,
        send: (events) => sendActivity(events),
    });
    setActivitySession(session);
    return session;
}

/** Job public id from the address bar (`?prompt=`), same as the plugin host. */
export function activityPageJob(): string | null {
    if (typeof window === 'undefined') {
        return null;
    }
    return pagePromptFromSearch(window.location.search);
}

export function ActivityProvider({ children }: IActivityProviderProps): ReactNode {
    const { user } = useAuthUser();

    useEffect(() => {
        const session = ensureSession();
        session.setAppActive(document.visibilityState === 'visible');
        setSessionReady(true);

        const onVisibility = () => {
            const active = document.visibilityState === 'visible';
            session.setAppActive(active);
            if (!active) {
                void session.flush();
            }
        };
        const onPageHide = () => {
            session.setAppActive(false);
            const pending = session.pending();
            if (pending.length > 0) {
                sendActivityKeepalive(pending);
            }
        };

        document.addEventListener('visibilitychange', onVisibility);
        window.addEventListener('pagehide', onPageHide);
        const timer = setInterval(() => {
            void session.flush();
        }, ACTIVITY_FLUSH_MS);

        return () => {
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('pagehide', onPageHide);
            clearInterval(timer);
            session.leavePage();
            setActivitySession(null);
            setSessionReady(false);
        };
    }, []);

    useEffect(() => {
        getActivitySession()?.setPolicy(user?.activity ?? null);
    }, [user?.activity]);

    return children;
}
