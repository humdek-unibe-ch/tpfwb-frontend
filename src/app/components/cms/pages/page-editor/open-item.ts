/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { ROUTES } from '../../../../../config/routes.config';
import type { TOpenItem } from './editor.types';

/** `/<keyword>/settings` has the page itself open, `/<keyword>/<id>` one section, `/<keyword>` nothing yet (see `PageEditor`). */
export function openItemAddress(keyword: string, item: TOpenItem): string {
    const address = `${ROUTES.ADMIN_PAGES}/${encodeURIComponent(keyword)}`;
    if (item === null) return address;
    return `${address}/${item === 'page' ? 'settings' : item}`;
}

/** Reads the page and what is open in it back from the address. */
export function readOpenItem(pathname: string): { keyword: string | null; open: TOpenItem } {
    const [keyword, item] = pathname.startsWith(`${ROUTES.ADMIN_PAGES}/`)
        ? pathname.slice(ROUTES.ADMIN_PAGES.length + 1).split('/')
        : [];
    if (!keyword) return { keyword: null, open: null };
    const sectionId = Number.parseInt(item ?? '', 10);
    return { keyword: decodeURIComponent(keyword), open: item === 'settings' ? 'page' : Number.isNaN(sectionId) ? null : sectionId };
}
