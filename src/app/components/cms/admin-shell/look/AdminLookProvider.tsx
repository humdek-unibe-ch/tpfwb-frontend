/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

/**
 * `AdminLookContext`: how the admin looks for this person (menu layout, colour, collapsed menu, shade).
 *
 * The account holds the choice (D399). The server resolves it (`resolveAdminLookSSR`) and hands it down as
 * `initialLook`, so the first paint is right; afterwards the cached user data is the source, and a cookie keeps
 * a copy. While an administrator acts as another person the user data is the other person's: the
 * administrator's own look stays, and a change holds for this tab and the cookie only.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { IAdminLook } from '@tpfwb/shared';
import { ADMIN_LOOK_COOKIE, LONG_LIVED_COOKIE_MAX_AGE } from '../../../../../config/cookie-names';
import { useDisplaySettings } from '../../../../../hooks/useDisplaySettings';
import { useIsClient } from '../../../../../hooks/useIsClient';
import { writeBrowserCookie } from '../../../../../utils/auth.utils';
import { isActingAsAnother } from '../../../../store/impersonation.store';

interface IAdminLookContextValue {
    look: IAdminLook;
    update: (patch: Partial<IAdminLook>) => void;
}

const AdminLookContext = createContext<IAdminLookContextValue | null>(null);

function isSameLook(a: IAdminLook, b: IAdminLook): boolean {
    return (
        a.layout === b.layout &&
        a.accent === b.accent &&
        a.menu_collapsed === b.menu_collapsed &&
        a.shade_branch === b.shade_branch
    );
}

export function AdminLookProvider({ children, initialLook }: { children: ReactNode; initialLook: IAdminLook }) {
    const { display, canSave, save } = useDisplaySettings();
    const isClient = useIsClient();
    const [look, setLook] = useState(initialLook);

    // Before hydration only the server knows whose user data this is, so `initialLook` stands until then.
    const accountLook = isClient && canSave && !isActingAsAnother() ? display?.admin : undefined;
    if (accountLook && !isSameLook(accountLook, look)) {
        setLook(accountLook);
    }

    useEffect(() => {
        writeBrowserCookie(ADMIN_LOOK_COOKIE, encodeURIComponent(JSON.stringify(look)), LONG_LIVED_COOKIE_MAX_AGE);
    }, [look]);

    const update = useCallback(
        (patch: Partial<IAdminLook>) => {
            if (canSave && !isActingAsAnother()) save({ admin: patch });
            else setLook((current) => ({ ...current, ...patch }));
        },
        [canSave, save],
    );

    const value = useMemo<IAdminLookContextValue>(() => ({ look, update }), [look, update]);

    return <AdminLookContext.Provider value={value}>{children}</AdminLookContext.Provider>;
}

/** The admin's look and how to change it. */
export function useAdminLook(): IAdminLookContextValue {
    const context = useContext(AdminLookContext);
    if (context) return context;
    throw new Error('useAdminLook must be used inside AdminLookProvider');
}
