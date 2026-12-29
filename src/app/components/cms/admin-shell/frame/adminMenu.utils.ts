/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IAdminMenuArea, IAdminMenuEntry, TAdminMenuAreaId } from './adminMenu.types';

/** Addresses that belong to Pages without being an entry of it. */
const PAGES_PREFIXES = ['/admin/pages', '/admin/preview'];
const PAGE_EDITOR_PREFIX = '/admin/pages/';
/** The menu builder opens on this menu when its address names none. */
const DEFAULT_MENU_QUERY = 'menu=web_header';

function isAtOrBelow(pathname: string, path: string): boolean {
    return pathname === path || pathname.startsWith(`${path}/`);
}

/** Whether every value of the entry's own query stands in the address. */
function isQueryIn(query: string | undefined, search: string): boolean {
    if (!query) return true;
    const given = new URLSearchParams(search);
    if (!given.has('menu')) new URLSearchParams(DEFAULT_MENU_QUERY).forEach((value, key) => given.set(key, value));
    return Array.from(new URLSearchParams(query)).every(([key, value]) => given.get(key) === value);
}

function flat(entries: IAdminMenuEntry[]): IAdminMenuEntry[] {
    return entries.flatMap((entry) => [entry, ...flat(entry.children ?? [])]);
}

export function entriesOf(area: IAdminMenuArea): IAdminMenuEntry[] {
    return area.groups.flatMap((group) => flat(group.entries));
}

/** An area without a list of its own (Dashboard) opens at once. */
export function hasList(area: IAdminMenuArea): boolean {
    return area.groups.length > 0 || area.actions.length > 0;
}

/** The area a screen belongs to: the one whose entry fits the address best; a screen no entry fits is Dashboard's. */
export function areaOfPath(areas: IAdminMenuArea[], pathname: string, search: string): TAdminMenuAreaId {
    if (PAGES_PREFIXES.some((prefix) => isAtOrBelow(pathname, prefix))) return 'pages';
    let best: { id: TAdminMenuAreaId; length: number } = { id: 'dashboard', length: 0 };
    for (const area of areas) {
        for (const { href } of entriesOf(area)) {
            const [path, query] = href.split('?');
            const length = isQueryIn(query, search) ? href.length : path.length;
            if (isAtOrBelow(pathname, path) && length > best.length) best = { id: area.id, length };
        }
    }
    return best.id;
}

/** Whether the entry is the open screen. A page stays current while one of its sections is open. */
export function isCurrentEntry(entry: IAdminMenuEntry, pathname: string, search: string): boolean {
    const [path, query] = entry.href.split('?');
    const isHere = path.startsWith(PAGE_EDITOR_PREFIX) ? isAtOrBelow(pathname, path) : pathname === path;
    return isHere && isQueryIn(query, search);
}

/** The entries above an entry, from the root down, without the entry itself. */
export function ancestorIds(entries: IAdminMenuEntry[], id: string): string[] {
    for (const entry of entries) {
        const children = entry.children ?? [];
        if (children.some((child) => child.id === id)) return [entry.id];
        const below = ancestorIds(children, id);
        if (below.length > 0) return [entry.id, ...below];
    }
    return [];
}

/**
 * Where the icon of a tree row starts, in px. Pages stand a little inside their group, every level 16 px further;
 * from the fourth level on the step is smaller, so a deep name keeps some room.
 */
export function indentOf(level: number): number {
    return 22 + Math.min(level, 3) * 16 + Math.max(level - 3, 0) * 10;
}
