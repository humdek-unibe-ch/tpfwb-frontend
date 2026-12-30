/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { TAdminLayout } from '@tpfwb/shared';
import type { TAdminMenuAreaId } from './adminMenu.types';

/** The widths and heights of the frame, in px. `AdminFrame.module.css` draws with the same numbers. */
export const BAR_WIDTH = 80;
export const COLUMN_WIDTH = 270;
export const MENU_WIDTH = 300;
export const ROW_HEIGHT = 56;
export const DRAWER_WIDTH = 300;

/** How wide the menu at the left is; 0: there is none. */
export function menuWidth(layout: TAdminLayout, isCollapsed: boolean, hasColumn: boolean): number {
    if (layout === 'two') return isCollapsed || !hasColumn ? 0 : COLUMN_WIDTH;
    if (isCollapsed) return BAR_WIDTH;
    if (layout === 'one') return MENU_WIDTH;
    // The column holds the search too, so it also stands beside an area without entries (Dashboard).
    return BAR_WIDTH + COLUMN_WIDTH;
}

/** What an area takes in the top bar, with its side space. */
const AREA_WIDTHS: Record<TAdminMenuAreaId, number> = {
    dashboard: 95,
    'cms-apps': 93,
    'app-configs': 103,
    pages: 63,
    menus: 67,
    users: 132,
    content: 76,
    automation: 99,
    system: 72,
};
const AREA_GAP = 4;
const ARROW_WIDTH = 20;
const MORE_WIDTH = 78;
/** Logo and name, the search at its narrowest, the person, and the space between the parts. */
const TOP_BAR_PARTS = 164 + 110 + 40 + 5 * 12;
const PREVIEW_WIDTH = 108;
/** With its word, and as an icon alone (below 1100 px, see `AdminFrame.module.css`). */
const DEBUG_WIDTH = { word: 92, icon: 48 };
const DEBUG_WORD_FROM = 1100;
/** The area that gives up its place first stands first. Pages always stays. */
const GOES_FIRST: TAdminMenuAreaId[] = ['system', 'automation', 'content', 'users', 'menus', 'app-configs', 'cms-apps', 'dashboard'];

/** The areas that find no room in the top bar and go behind `More`. */
export function areasBehindMore(
    areaIds: TAdminMenuAreaId[],
    shownAreaId: TAdminMenuAreaId,
    windowWidth: number,
    hasDebug: boolean,
): TAdminMenuAreaId[] {
    const debug = windowWidth > DEBUG_WORD_FROM ? DEBUG_WIDTH.word : DEBUG_WIDTH.icon;
    const room = windowWidth - TOP_BAR_PARTS - PREVIEW_WIDTH - (hasDebug ? debug : 0);
    const behind: TAdminMenuAreaId[] = [];
    const taken = (): number => {
        const shown = areaIds.filter((id) => !behind.includes(id));
        const areas = shown.reduce((sum, id) => sum + AREA_WIDTHS[id] + AREA_GAP, 0) + (shown.includes(shownAreaId) ? ARROW_WIDTH : 0);
        if (behind.length === 0) return areas;
        // `More` says the name of the open area when that one stands behind it.
        return areas + (behind.includes(shownAreaId) ? AREA_WIDTHS[shownAreaId] + ARROW_WIDTH : MORE_WIDTH);
    };
    for (const id of GOES_FIRST) {
        if (taken() <= room) break;
        if (areaIds.includes(id)) behind.push(id);
    }
    return behind;
}
