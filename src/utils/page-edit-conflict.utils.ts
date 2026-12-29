/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * What the server refused on a page's draft write (live-sync contracts C8 and C9), told to the page
 * editor.
 *
 * - `stale`: `409 stale_page_version`. The draft was changed elsewhere. The editor reloads the
 *   draft; its forms keep what the person typed and did not save (`keepTyped` in `typedValues.ts`).
 * - `locked`: `409 page_locked`. Someone else holds the edit lock; the status of the lock is the
 *   data of the answer, so the editor can say who.
 *
 * `base.api.ts` raises both from its response interceptor, so every draft write is covered, not
 * only the ones the editor started itself.
 *
 * This module must stay free of React: `base.api.ts` imports it, and server components import
 * `base.api.ts`.
 */
import type { IPageLockStatus } from '@tpfwb/shared';

export type TPageEditConflict =
    | { kind: 'stale'; pageId: number; currentVersion: number | null }
    | { kind: 'locked'; pageId: number; status: IPageLockStatus | null };

type TConflictListener = (conflict: TPageEditConflict) => void;

const listeners = new Set<TConflictListener>();

/** Listen to every conflict. Returns the unsubscribe function. */
export function subscribePageEditConflict(listener: TConflictListener): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function notifyPageEditConflict(conflict: TPageEditConflict): void {
    for (const listener of [...listeners]) {
        try {
            listener(conflict);
        } catch {
            /* a listener never breaks the others */
        }
    }
}

/** Test helper: forget everything. */
export function resetPageEditConflictsForTests(): void {
    listeners.clear();
}
