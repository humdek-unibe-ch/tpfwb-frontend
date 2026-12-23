/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Activity session (P12-A6): nothing while untracked, visible time pauses while
 * hidden, a 2xx settles and a network error keeps the batch.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IActivityEventInput, IUserActivity } from '../../shared';
import { createActivitySession } from '../../utils/activity/activitySession';
import { ACTIVITY_QUEUE_KEY, writeActivityQueueToStorage } from '../../utils/activity/activityQueue';
import type { TActivitySendResult } from '../../api/activity.api';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

const PAGE = { pageId: 4, pageRef: 'page:4@v1', track: true };
const TRACKED: IUserActivity = {
    tracked: true,
    kinds: { page_view: true, click: true },
    choice: 'none',
    share: null,
};

function memoryStorage(initial: string | null = null): Storage {
    const data = new Map<string, string>();
    if (initial !== null) {
        data.set(ACTIVITY_QUEUE_KEY, initial);
    }
    return {
        get length() {
            return data.size;
        },
        clear() {
            data.clear();
        },
        getItem(key: string) {
            return data.get(key) ?? null;
        },
        setItem(key: string, value: string) {
            data.set(key, value);
        },
        removeItem(key: string) {
            data.delete(key);
        },
        key() {
            return null;
        },
    };
}

function session(options: {
    sessionId: string;
    now?: number;
    storage?: Storage;
    send?: (events: IActivityEventInput[]) => Promise<TActivitySendResult>;
}) {
    let now = options.now ?? 1_700_000_000_000;
    let ids = 0;
    const storage = options.storage ?? memoryStorage();
    const sent: IActivityEventInput[][] = [];
    const tracker = createActivitySession({
        sessionId: options.sessionId,
        now: () => now,
        newId: () => {
            ids += 1;
            return `00000000-0000-4000-8000-${String(ids).padStart(12, '0')}`;
        },
        storage,
        send: options.send ?? (async (events) => {
            sent.push(events);
            return { settled: true };
        }),
    });
    return {
        tracker,
        storage,
        sent,
        advance(ms: number) {
            now += ms;
        },
    };
}

describe('ActivityProvider session', () => {
    beforeEach(() => {
        // no shared state
    });

    it('queues nothing while untracked', async () => {
        const h = session({ sessionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' });
        h.tracker.setPolicy({ ...TRACKED, tracked: false });
        h.tracker.showPage(PAGE);
        h.advance(5000);
        h.tracker.leavePage();
        expect(h.tracker.pending()).toEqual([]);
    });

    it('pauses while hidden and keeps a session_id', async () => {
        const h = session({ sessionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' });
        h.tracker.setPolicy(TRACKED);
        h.tracker.showPage(PAGE);
        h.advance(3000);
        h.tracker.setAppActive(false);
        h.advance(2000);
        const pending = h.tracker.pending();
        expect(pending).toHaveLength(1);
        expect(pending[0].kind).toBe('page_view');
        expect(pending[0].visible_ms).toBe(3000);
        expect(pending[0].session_id).toBe('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    });

    it('settles on 2xx and keeps the batch after a rejection', async () => {
        const storage = memoryStorage();
        writeActivityQueueToStorage(storage, [
            {
                client_event_id: '11111111-1111-4111-8111-111111111111',
                session_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
                kind: 'page_view',
                page_id: 4,
                page_ref: 'page:4@v1',
                started_at: new Date(1_700_000_000_000).toISOString(),
                visible_ms: 1000,
            },
        ]);

        const network = session({
            sessionId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
            storage,
            send: async () => ({ settled: false, retry: true }),
        });
        await network.tracker.flush();
        expect(storage.getItem(ACTIVITY_QUEUE_KEY)).not.toBeNull();

        const ok = session({
            sessionId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
            storage,
            send: async () => ({ settled: true }),
        });
        await ok.tracker.flush();
        expect(storage.getItem(ACTIVITY_QUEUE_KEY)).toBeNull();
    });

    it('keeps an event queued during a flush', async () => {
        const run = async (result: TActivitySendResult): Promise<Array<number | undefined>> => {
            let settle: ((value: TActivitySendResult) => void) | undefined;
            const h = session({
                sessionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
                send: () => new Promise((resolve) => {
                    settle = resolve;
                }),
            });
            h.tracker.setPolicy(TRACKED);
            h.tracker.showPage(PAGE);
            h.tracker.queueClick(10);
            const pendingFlush = h.tracker.flush();
            h.tracker.queueClick(20);
            settle?.(result);
            await pendingFlush;
            return h.tracker.pending().map((event) => event.section_id);
        };

        expect(await run({ settled: true })).toEqual([20]);
        expect(await run({ settled: false, retry: true })).toEqual([10, 20]);
    });

    it('ActivityProvider flushes on visibility and mounts in providers', () => {
        const providers = read('providers/providers.tsx');
        expect(providers).toMatch(/ActivityProvider/);
        const provider = read('providers/ActivityProvider.tsx');
        expect(provider).toMatch(/ACTIVITY_FLUSH_MS/);
        expect(provider).toMatch(/session\.flush/);
        expect(provider).toMatch(/visibilitychange/);
        expect(provider).toMatch(/useActivitySessionReady/);
        expect(provider).toMatch(/useSyncExternalStore/);
        expect(provider).toMatch(/setSessionReady/);
        const pageClient = read('app/[[...slug]]/DynamicPageClient.tsx');
        expect(pageClient).toMatch(/useActivitySessionReady/);
        expect(pageClient).toMatch(/activitySessionReady/);
    });
});
