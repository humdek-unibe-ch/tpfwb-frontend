/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { createDeviceStore, readFlags } from './deviceStore';

/** Which list screens have their count tiles opened, per device (like the column choices). Folded by default. */
const openedTiles = createDeviceStore('tiles', readFlags);

/** Whether a screen shows its count tiles (folded by default) and the toggle the header count uses. */
export function useStatusTilesOpen(screenId: string): { opened: boolean; toggle: () => void } {
    const opened = openedTiles.use((screens) => screens[screenId] ?? false);
    return {
        opened,
        toggle: () => openedTiles.set({ ...openedTiles.get(), [screenId]: !openedTiles.get()[screenId] }),
    };
}
