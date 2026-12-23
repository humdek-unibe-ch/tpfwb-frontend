/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * One tab-start activity session: page views and clicks are queued with this
 * session id. Visible time counts only while `document.visibilityState` is
 * `visible`. Nothing is queued while the person is not tracked.
 */
import type { IActivityEventInput, IUserActivity } from '../../shared';
import type { TActivitySendResult } from '../../api/activity.api';
import {
    ACTIVITY_QUEUE_KEY,
    nextBatch,
    prepareQueue,
    readActivityQueueFromStorage,
    writeActivityQueueToStorage,
} from './activityQueue';

export interface IActivityOpenPage {
    pageId: number;
    pageRef: string;
    track: boolean;
    job?: string | null;
}

export interface IActivitySessionDeps {
    sessionId: string;
    now: () => number;
    newId: () => string;
    storage: Storage;
    send: (events: IActivityEventInput[]) => Promise<TActivitySendResult>;
}

interface IOpenView {
    page: IActivityOpenPage;
    startedAt: number;
    visibleMs: number;
    lastTick: number;
    counting: boolean;
}

function isSettled(result: TActivitySendResult): boolean {
    return result.settled === true;
}

export function createActivitySession(deps: IActivitySessionDeps) {
    let policy: IUserActivity | null = null;
    let page: IActivityOpenPage | null = null;
    let view: IOpenView | null = null;
    let appActive = true;
    let flushing: Promise<void> | null = null;

    const iso = (ms: number): string => new Date(ms).toISOString();

    const canTrackPage = (): boolean =>
        Boolean(policy?.tracked && policy.kinds.page_view && page?.track);

    const pauseView = (): void => {
        if (!view || !view.counting) {
            return;
        }
        const now = deps.now();
        view.visibleMs += Math.max(0, now - view.lastTick);
        view.counting = false;
        view.lastTick = now;
    };

    const startView = (): void => {
        if (!canTrackPage() || !page) {
            view = null;
            return;
        }
        const now = deps.now();
        view = {
            page,
            startedAt: now,
            visibleMs: 0,
            lastTick: now,
            counting: appActive,
        };
    };

    const queue = (event: IActivityEventInput): void => {
        const stored = readActivityQueueFromStorage(deps.storage);
        const next = prepareQueue([...stored, event], deps.now());
        writeActivityQueueToStorage(deps.storage, next);
    };

    const finishView = (): void => {
        if (!view) {
            return;
        }
        pauseView();
        const ended = deps.now();
        const event: IActivityEventInput = {
            client_event_id: deps.newId(),
            session_id: deps.sessionId,
            kind: 'page_view',
            page_id: view.page.pageId,
            page_ref: view.page.pageRef,
            started_at: iso(view.startedAt),
            ended_at: iso(ended),
            visible_ms: view.visibleMs,
        };
        if (view.page.job) {
            event.job = view.page.job;
        }
        view = null;
        queue(event);
    };

    return {
        sessionId: deps.sessionId,
        setPolicy(next: IUserActivity | null): void {
            policy = next;
            if (!canTrackPage()) {
                view = null;
            } else if (!view) {
                startView();
            }
        },
        setAppActive(active: boolean): void {
            if (appActive === active) {
                return;
            }
            appActive = active;
            if (!active) {
                finishView();
                return;
            }
            startView();
        },
        showPage(next: IActivityOpenPage): void {
            if (page && view && page.pageId === next.pageId && page.pageRef === next.pageRef) {
                page = next;
                return;
            }
            finishView();
            page = next;
            startView();
        },
        leavePage(): void {
            finishView();
            page = null;
        },
        queueClick(sectionId: number): void {
            if (!policy?.tracked || !policy.kinds.click || !page?.track) {
                return;
            }
            const now = deps.now();
            const event: IActivityEventInput = {
                client_event_id: deps.newId(),
                session_id: deps.sessionId,
                kind: 'click',
                page_id: page.pageId,
                page_ref: page.pageRef,
                section_id: sectionId,
                started_at: iso(now),
            };
            if (page.job) {
                event.job = page.job;
            }
            queue(event);
        },
        async flush(): Promise<void> {
            if (flushing !== null) {
                return flushing;
            }
            flushing = (async () => {
                const queueNow = prepareQueue(readActivityQueueFromStorage(deps.storage), deps.now());
                const batch = nextBatch(queueNow);
                if (batch.length === 0) {
                    writeActivityQueueToStorage(deps.storage, queueNow);
                    return;
                }
                const result = await deps.send(batch);
                // Read the queue again: a click or page view queued during the upload must stay.
                const after = prepareQueue(readActivityQueueFromStorage(deps.storage), deps.now());
                if (isSettled(result)) {
                    const sent = new Set(batch.map((event) => event.client_event_id));
                    writeActivityQueueToStorage(
                        deps.storage,
                        after.filter((event) => !sent.has(event.client_event_id)),
                    );
                    return;
                }
                writeActivityQueueToStorage(deps.storage, after);
            })();
            try {
                return await flushing;
            } finally {
                flushing = null;
            }
        },
        pending(): IActivityEventInput[] {
            return readActivityQueueFromStorage(deps.storage);
        },
        /** Snapshot of the raw storage value (tests). */
        storageKey: ACTIVITY_QUEUE_KEY,
    };
}

export type TActivitySession = ReturnType<typeof createActivitySession>;

let current: TActivitySession | null = null;

export function setActivitySession(session: TActivitySession | null): void {
    current = session;
}

export function getActivitySession(): TActivitySession | null {
    return current;
}
