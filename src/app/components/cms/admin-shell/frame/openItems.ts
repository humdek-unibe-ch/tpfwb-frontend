/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useCallback, useSyncExternalStore } from 'react';

/**
 * What is open in the menu, remembered in this browser (FN29) as a list of ids. Something that starts folded stands
 * in the list while it is open; something that starts open stands there with `closed:` while it is folded, so a new
 * group shows as it should without an entry.
 */
const STORAGE_KEY = 'admin-menu-open';
const CLOSED = 'closed:';
const NOTHING: readonly string[] = [];

const listeners = new Set<() => void>();
let cached: { raw: string | null; ids: readonly string[] } = { raw: null, ids: NOTHING };

function read(): readonly string[] {
    let raw: string | null = null;
    try {
        raw = localStorage.getItem(STORAGE_KEY);
    } catch {
        // No storage in this browser: everything stands as it starts.
    }
    if (raw !== cached.raw) {
        let ids: readonly string[] = NOTHING;
        try {
            const parsed: unknown = JSON.parse(raw ?? '[]');
            if (Array.isArray(parsed)) ids = parsed.filter((id): id is string => typeof id === 'string');
        } catch {
            // A broken value counts as none.
        }
        cached = { raw, ids };
    }
    return cached.ids;
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    window.addEventListener('storage', listener);
    return () => {
        listeners.delete(listener);
        window.removeEventListener('storage', listener);
    };
}

function write(ids: Set<string>): void {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(ids)));
    } catch {
        // Full or private storage: the menu still works, it only forgets.
    }
    listeners.forEach((listener) => listener());
}

export interface IOpenItem {
    id: string;
    startsClosed: boolean;
}

export function setItemsOpen(items: IOpenItem[], isOpen: boolean): void {
    const ids = new Set(read());
    let changed = false;
    for (const { id, startsClosed } of items) {
        const mark = startsClosed ? id : `${CLOSED}${id}`;
        const shouldStand = startsClosed === isOpen;
        if (ids.has(mark) === shouldStand) continue;
        changed = true;
        if (shouldStand) ids.add(mark);
        else ids.delete(mark);
    }
    if (changed) write(ids);
}

/** Whether an item is open. The server and the first draw in the browser show everything as it starts. */
export function useIsItemOpen(): (item: IOpenItem) => boolean {
    const ids = useSyncExternalStore(subscribe, read, () => NOTHING);
    return useCallback(
        ({ id, startsClosed }: IOpenItem) => (startsClosed ? ids.includes(id) : !ids.includes(`${CLOSED}${id}`)),
        [ids],
    );
}
