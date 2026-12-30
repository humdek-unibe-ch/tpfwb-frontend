/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { createDeviceStore, readFlags } from './deviceStore';

/** Which list screens have their filter card opened, per device (like the count tiles). Folded by default. */
const openedCards = createDeviceStore('filters', readFlags);

export function setFilterCardOpen(screenId: string, isOpen: boolean): void {
    openedCards.set({ ...openedCards.get(), [screenId]: isOpen });
}

/** Whether a screen shows its filter card (folded by default) and the toggle its Filters button uses. */
export function useFilterCardOpen(screenId: string): { opened: boolean; toggle: () => void; close: () => void } {
    const opened = openedCards.use((screens) => screens[screenId] ?? false);
    return {
        opened,
        toggle: () => setFilterCardOpen(screenId, !openedCards.get()[screenId]),
        close: () => setFilterCardOpen(screenId, false),
    };
}
