/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { create } from 'zustand';
import type { IAdminMenuArea, TAdminMenuAreaId } from './adminMenu.types';
import { areaOfPath } from './adminMenu.utils';

/**
 * The area a person chose, and the address it holds for. It lives outside the shell, because every admin screen
 * mounts a shell of its own. Without it "All apps" of App configs would show the entries of CMS Apps: both open the
 * same screen.
 */
const useChosenArea = create<{ chosen: { address: string; areaId: TAdminMenuAreaId } | null }>(() => ({ chosen: null }));

/** The area whose entries the menu shows once `address` is open. */
export function chooseArea(address: string, areaId: TAdminMenuAreaId): void {
    useChosenArea.setState({ chosen: { address, areaId } });
}

/** Where the person is, for the menu. */
export function useMenuAddress(): { pathname: string; search: string; address: string } {
    const pathname = usePathname() ?? '';
    const query = useSearchParams()?.toString() ?? '';
    const search = query ? `?${query}` : '';
    return { pathname, search, address: `${pathname}${search}` };
}

/** The area whose entries are shown: the one of the open screen, until the person looks into another one. */
export function useShownArea(areas: IAdminMenuArea[]): { shownAreaId: TAdminMenuAreaId; showArea: (id: TAdminMenuAreaId) => void } {
    const { pathname, search, address } = useMenuAddress();
    const chosen = useChosenArea((state) => state.chosen);

    // A choice ends with the address it was made for.
    useEffect(() => {
        const { chosen: latest } = useChosenArea.getState();
        if (latest && latest.address !== address) useChosenArea.setState({ chosen: null });
    }, [address]);

    return {
        shownAreaId: chosen?.address === address ? chosen.areaId : areaOfPath(areas, pathname, search),
        showArea: (id) => chooseArea(address, id),
    };
}
