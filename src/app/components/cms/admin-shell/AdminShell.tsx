/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { AppShell } from '@mantine/core';
import { useHotkeys } from '@mantine/hooks';
import { useRouter } from 'next/navigation';
import { ROUTES } from '../../../../config/routes.config';
import { useFocusMainOnNavigation } from '../../../../hooks/useFocusMainOnNavigation';
import { useIsClient } from '../../../../hooks/useIsClient';
import { useAuthStatus } from '../../../../hooks/useUserData';
import { SkipLink } from '../../shared/a11y/SkipLink';
import { hasList } from './frame/adminMenu.utils';
import { FrameOne } from './frame/FrameOne';
import { FramePhone } from './frame/FramePhone';
import { FrameRail } from './frame/FrameRail';
import { FrameTwo } from './frame/FrameTwo';
import { menuWidth, ROW_HEIGHT } from './frame/frameSizes';
import { NavigationSearch } from './frame/search/NavigationSearch';
import { useAdminMenu } from './frame/useAdminMenu';
import { useMenuAddress, useShownArea } from './frame/useShownArea';
import { useAdminLook } from './look/AdminLookProvider';
import { AdminThemeProvider } from './theme/AdminThemeProvider';
import classes from './AdminShell.module.css';

const FRAMES = { rail: FrameRail, one: FrameOne, two: FrameTwo };

interface IAdminShellProps {
    children: ReactNode;
    /** Gives Main a definite height so `height: 100%` children resolve. */
    fullHeightMain?: boolean;
}

/**
 * The frame every admin screen stands in: one menu list (`useAdminMenu`) in the layout the person chose, and the
 * same drawer for all of them on a phone. Which of the two is seen is decided by CSS, not by a script, so the first
 * paint is right on both.
 */
export function AdminShell({ children, fullHeightMain = false }: IAdminShellProps) {
    const isClient = useIsClient();
    const { pathname } = useMenuAddress();
    const { look, update } = useAdminLook();
    const { areas, isBusy, dialogs, searchData, deletedPages } = useAdminMenu();
    const { shownAreaId, showArea } = useShownArea(areas);
    const [isPersonOpen, setIsPersonOpen] = useState(false);
    const [focusToken, setFocusToken] = useState(0);
    const collapsed = look.menu_collapsed;

    // A menu that is drawn anew draws a new search field: it must not take the cursor for a request already answered.
    const toggle = () => {
        setFocusToken(0);
        update({ menu_collapsed: !collapsed });
    };
    const openPerson = (isOpen: boolean) => {
        setFocusToken(0);
        setIsPersonOpen(isOpen);
    };
    const requestSearch = () => {
        // An open dialog keeps the cursor.
        if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
        // The top bar always shows its search field; the other two layouts only with the menu open.
        if (collapsed && look.layout !== 'two') update({ menu_collapsed: false });
        setFocusToken((token) => token + 1);
    };
    useHotkeys([['mod+B', toggle]]);
    useHotkeys([['mod+K', requestSearch]], []);
    useFocusMainOnNavigation();
    // Derive auth from our SSR-hydrated `['user-data']` cache rather than
    // Refine's separate `useIsAuthenticated` query, which starts every
    // render with `isLoading: true` and caused the admin shell to flash
    // empty on every reload even though the cookie + user payload were
    // already present.
    const { isAuthenticated, isLoading: isAuthLoading, isBackendUnavailable } = useAuthStatus();
    const router = useRouter();

    // The server layout (`src/app/admin/layout.tsx`) already verifies
    // `tpfwb_auth` exists and calls `/auth/user-data`. This effect only handles
    // the *mid-session expiry* case: the BFF returns a genuine 401 and
    // `useAuthStatus` resolves to `isAuthenticated === false`, so we bounce
    // the user to login.
    //
    // It deliberately does NOT bounce on a TRANSIENT backend outage
    // (`isBackendUnavailable`): while the manager restarts Symfony for a
    // plugin/system operation, user-data briefly answers 5xx/network and the
    // operator must stay put — the transient-aware retry recovers in place
    // instead of sending them to the login page (and making them think the
    // session expired).
    useEffect(() => {
        if (!isAuthLoading && !isAuthenticated && !isBackendUnavailable) {
            router.replace(ROUTES.LOGIN);
        }
    }, [isAuthenticated, isAuthLoading, isBackendUnavailable, router]);

    if (!isAuthLoading && !isAuthenticated && !isBackendUnavailable) {
        return null;
    }

    // While the menu is still loading the address says whether there will be a column.
    const shownArea = areas.find((area) => area.id === shownAreaId);
    const hasColumn = isBusy ? pathname !== '/admin' : shownArea !== undefined && hasList(shownArea);
    const width = menuWidth(look.layout, collapsed, hasColumn);
    const ariaBusy = isBusy || !isClient;
    const menu = { areas, isBusy, ariaBusy, shownAreaId, hasColumn, shadeBranch: look.shade_branch };
    const renderSearch = (token: number) => (
        <NavigationSearch adminPagesData={searchData} deletedPages={deletedPages} focusToken={token} />
    );
    const Frame = FRAMES[look.layout];

    return (
        <AdminThemeProvider>
            <AppShell
                className={classes.shell}
                navbar={{ width, breakpoint: 'sm', collapsed: { mobile: true, desktop: width === 0 } }}
                header={{ height: { base: ROW_HEIGHT, sm: look.layout === 'two' ? ROW_HEIGHT : 0 } }}
                transitionDuration={0}
                padding={0}
            >
                <SkipLink label="Skip to content" />
                <FramePhone {...menu} search={renderSearch(0)} />
                <Frame
                    {...menu}
                    onShowArea={showArea}
                    search={renderSearch(focusToken)}
                    onSearch={requestSearch}
                    collapsed={collapsed}
                    onToggle={toggle}
                    isPersonOpen={isPersonOpen}
                    onPersonOpenChange={openPerson}
                />
                {/* `100dvh` (not `h-screen`): Mantine pads Main by the
                    navbar/header offsets, which `h-screen` would overflow. */}
                <AppShell.Main
                    id="main-content"
                    tabIndex={-1}
                    className={`${classes.main} ${fullHeightMain ? 'flex flex-col overflow-hidden' : 'max-h-screen'}`}
                    style={fullHeightMain ? { height: '100dvh' } : undefined}
                    data-folded={(look.layout === 'two' && collapsed && hasColumn) || undefined}
                >
                    {children}
                </AppShell.Main>
            </AppShell>
            {dialogs}
        </AdminThemeProvider>
    );
}
