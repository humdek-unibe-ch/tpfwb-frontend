/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useCallback } from 'react';
import { createDeviceStore } from '../../../../store/deviceStore';

/**
 * What is open in the menu, remembered on this device (FN29) as a list of ids. Something that starts folded stands
 * in the list while it is open; something that starts open stands there with `closed:` while it is folded, so a new
 * group shows as it should without an entry.
 */
const CLOSED = 'closed:';

const openIds = createDeviceStore('menu', (stored): readonly string[] =>
    Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : [],
);

export interface IOpenItem {
    id: string;
    startsClosed: boolean;
}

export function setItemsOpen(items: IOpenItem[], isOpen: boolean): void {
    const ids = new Set(openIds.get());
    let changed = false;
    for (const { id, startsClosed } of items) {
        const mark = startsClosed ? id : `${CLOSED}${id}`;
        const shouldStand = startsClosed === isOpen;
        if (ids.has(mark) === shouldStand) continue;
        changed = true;
        if (shouldStand) ids.add(mark);
        else ids.delete(mark);
    }
    if (changed) openIds.set(Array.from(ids));
}

/** Whether an item is open. */
export function useIsItemOpen(): (item: IOpenItem) => boolean {
    const ids = openIds.use((all) => all);
    return useCallback(
        ({ id, startsClosed }: IOpenItem) => (startsClosed ? ids.includes(id) : !ids.includes(`${CLOSED}${id}`)),
        [ids],
    );
}
