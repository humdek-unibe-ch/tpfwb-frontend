/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { Icon as TablerIcon } from '@tabler/icons-react';

export type TAdminMenuAreaId =
    | 'dashboard'
    | 'cms-apps'
    | 'app-configs'
    | 'pages'
    | 'menus'
    | 'users'
    | 'content'
    | 'automation'
    | 'system';

/** One line of the menu: always a link. */
export interface IAdminMenuEntry {
    /** Namespaced (`content:12`, `system:login`, `nav:users`), so an id never repeats across the groups. */
    id: string;
    label: string;
    href: string;
    icon: TablerIcon;
    children?: IAdminMenuEntry[];
    /** When the page was marked deleted (ISO 8601): the entry says "Deleted". */
    deletedAt?: string;
}

/** Entries that belong together. Without a label they stand directly in their area. */
export interface IAdminMenuGroup {
    id: string;
    label: string | null;
    icon: TablerIcon | null;
    entries: IAdminMenuEntry[];
    /** Folded until the person opens it, or opens something in it. */
    startsClosed?: boolean;
    /** Shown in place of the entries while there is none. */
    emptyText?: string;
}

/** What one can start from an area: a button (`onClick`) or a link (`href`). */
export interface IAdminMenuAction {
    id: string;
    label: string;
    /** The words on the button where the area already names the thing. */
    shortLabel: string;
    icon: TablerIcon;
    onClick?: () => void;
    href?: string;
}

export interface IAdminMenuArea {
    id: TAdminMenuAreaId;
    label: string;
    icon: TablerIcon;
    /** What a click on the area opens while the menu is open; `null`: it only shows its entries. */
    href: string | null;
    groups: IAdminMenuGroup[];
    actions: IAdminMenuAction[];
}
