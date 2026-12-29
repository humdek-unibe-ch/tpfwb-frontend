/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IAdminLook } from '@tpfwb/shared';

/** The admin's look for a person who never chose (D400): icon bar, Ink, menu open, no shade. */
export const DEFAULT_ADMIN_LOOK: IAdminLook = {
    layout: 'rail',
    accent: 'ink',
    menu_collapsed: false,
    shade_branch: false,
};

const LAYOUTS: readonly unknown[] = ['rail', 'one', 'two'] satisfies IAdminLook['layout'][];
const ACCENTS: readonly unknown[] = ['ink', 'indigo', 'teal'] satisfies IAdminLook['accent'][];

function readJson(raw: string | undefined): Partial<Record<keyof IAdminLook, unknown>> | null {
    try {
        return JSON.parse(raw ?? 'null') as Partial<Record<keyof IAdminLook, unknown>> | null;
    } catch {
        return null;
    }
}

/** Read the look from the cookie's JSON. Whatever is broken, missing or unknown gets its default. */
export function parseAdminLook(raw: string | undefined): IAdminLook {
    const stored = readJson(raw);
    return {
        layout: LAYOUTS.includes(stored?.layout) ? (stored?.layout as IAdminLook['layout']) : DEFAULT_ADMIN_LOOK.layout,
        accent: ACCENTS.includes(stored?.accent) ? (stored?.accent as IAdminLook['accent']) : DEFAULT_ADMIN_LOOK.accent,
        menu_collapsed: stored?.menu_collapsed === true,
        shade_branch: stored?.shade_branch === true,
    };
}
