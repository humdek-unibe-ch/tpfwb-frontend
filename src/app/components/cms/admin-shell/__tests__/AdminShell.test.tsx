/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw/http';
import type { ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { DEFAULT_ADMIN_LOOK } from '../../../../../config/admin-look.config';
import { REACT_QUERY_CONFIG } from '../../../../../config/react-query.config';
import { server } from '../../../../../test-utils/msw/server';
import { createTestQueryClient, renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { PreviewModeProvider } from '../../../contexts/PreviewModeContext';
import { userDataEnvelope } from '../../../../../test-utils/userData';
import { setJsdomScreenSize } from '../../../../../test-utils/jsdom-viewport';

/**
 * Higher-risk subject (Slice 6): the AdminShell gate. It must render the admin
 * area only for an authenticated session and otherwise render nothing while
 * redirecting to login. Hooks/children are mocked so the test isolates the gate.
 */
const { authState, replaceMock, sidebarState, routeState } = vi.hoisted(() => ({
    authState: { value: { isAuthenticated: true, isLoading: false, isBackendUnavailable: false } },
    replaceMock: vi.fn(),
    sidebarState: { collapsed: false },
    routeState: { pathname: '/admin/users' },
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ replace: replaceMock, push: vi.fn(), prefetch: vi.fn() }),
    usePathname: () => routeState.pathname,
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('../../../../../hooks/useUserData', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useAuthStatus: () => authState.value,
}));
// The menu's content has tests of its own (`frame/__tests__`); here one area with one entry is enough.
vi.mock('../frame/useAdminMenu', async () => {
    const { IconUser } = await import('@tabler/icons-react');
    const entries = [{ id: 'nav:users', label: 'Users', href: '/admin/users', icon: IconUser }];
    const users = { id: 'users', label: 'Users & Access', icon: IconUser, href: '/admin/users', actions: [], groups: [{ id: 'users', label: null, icon: null, entries }] };
    return { useAdminMenu: () => ({ areas: [users], isBusy: false, dialogs: null, searchData: {}, deletedPages: [] }) };
});
vi.mock('../frame/search/NavigationSearch', () => ({ NavigationSearch: () => <input aria-label="Search" /> }));
vi.mock('../../account/AccountMenu', () => ({ AccountMenu: () => <button type="button">person</button> }));

import { AdminShell } from '../AdminShell';
import { AdminLookProvider } from '../look/AdminLookProvider';

/** The shell as the admin layout mounts it: the person's account holds the collapsed menu. */
function renderShell(ui: ReactElement) {
    const admin = { ...DEFAULT_ADMIN_LOOK, menu_collapsed: sidebarState.collapsed };
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(
        REACT_QUERY_CONFIG.QUERY_KEYS.USER_DATA,
        userDataEnvelope({ color_scheme: null, admin }),
    );
    const withLook = (children: ReactElement) => <AdminLookProvider initialLook={admin}>{children}</AdminLookProvider>;
    const { rerender, ...view } = renderWithProviders(withLook(ui), { queryClient });
    return { ...view, rerender: (next: ReactElement) => rerender(withLook(next)) };
}

const menuOf = (root: ParentNode = document) => root.querySelector('nav[aria-label="Admin navigation"]');
const isCollapsed = (root?: ParentNode) => menuOf(root)?.querySelector('[aria-label="Expand menu"]') !== null;

describe('AdminShell gate', () => {
    beforeEach(() => {
        replaceMock.mockClear();
        sidebarState.collapsed = false;
        routeState.pathname = '/admin/users';
        authState.value = { isAuthenticated: true, isLoading: false, isBackendUnavailable: false };
    });

    it('renders children for an authenticated session', () => {
        authState.value = { isAuthenticated: true, isLoading: false, isBackendUnavailable: false };

        renderShell(
            <AdminShell>
                <div>admin-content</div>
            </AdminShell>,
        );

        expect(screen.getByText('admin-content')).toBeInTheDocument();
        expect(replaceMock).not.toHaveBeenCalled();
    });

    it('renders nothing and redirects to login when genuinely unauthenticated', () => {
        authState.value = { isAuthenticated: false, isLoading: false, isBackendUnavailable: false };

        renderShell(
            <AdminShell>
                <div>admin-content</div>
            </AdminShell>,
        );

        expect(screen.queryByText('admin-content')).not.toBeInTheDocument();
        expect(replaceMock).toHaveBeenCalled();
    });

    // The pages editor's Splitter sizes its panes with `height: 100%`, which
    // needs a definite-height parent — `max-h-screen` alone is not one.
    it('gives Main a definite height only when fullHeightMain is requested', () => {
        const { unmount } = renderShell(
            <AdminShell fullHeightMain>
                <div>admin-content</div>
            </AdminShell>,
        );

        const fullHeightMain = screen.getByText('admin-content').closest('main');
        expect(fullHeightMain?.style.height).toBe('100dvh');
        expect(fullHeightMain?.className).not.toContain('max-h-screen');

        unmount();

        renderShell(
            <AdminShell>
                <div>admin-content</div>
            </AdminShell>,
        );

        const defaultMain = screen.getByText('admin-content').closest('main');
        expect(defaultMain?.className).toContain('max-h-screen');
        expect(defaultMain?.style.height).toBe('');
    });

    it('stays put (renders children, no redirect) during a transient backend outage', () => {
        // Manager is restarting Symfony for a plugin/system operation: user-data
        // is briefly unavailable so `isAuthenticated` is false, but the outage is
        // transient. The operator must NOT be bounced to login.
        authState.value = { isAuthenticated: false, isLoading: false, isBackendUnavailable: true };

        renderShell(
            <AdminShell>
                <div>admin-content</div>
            </AdminShell>,
        );

        expect(screen.getByText('admin-content')).toBeInTheDocument();
        expect(replaceMock).not.toHaveBeenCalled();
    });

    it('shows the icon bar when the menu is collapsed on a wide screen', () => {
        sidebarState.collapsed = true;
        renderShell(
            <AdminShell>
                <div>admin-content</div>
            </AdminShell>,
        );

        expect(isCollapsed()).toBe(true);
        expect(menuOf()).toBeVisible();
        expect(screen.queryByRole('textbox', { name: 'Search' })).toBeNull();
    });

    it('draws the collapsed menu in the server markup, and the browser agrees', async () => {
        const admin = { ...DEFAULT_ADMIN_LOOK, menu_collapsed: true };
        const queryClient = createTestQueryClient();
        queryClient.setQueryData(
            REACT_QUERY_CONFIG.QUERY_KEYS.USER_DATA,
            userDataEnvelope({ color_scheme: null, admin }),
        );
        const tree = (
            <MantineProvider>
                <QueryClientProvider client={queryClient}>
                    <PreviewModeProvider initialPreviewMode={false}>
                        <AdminLookProvider initialLook={admin}>
                            <AdminShell>
                                <div>admin-content</div>
                            </AdminShell>
                        </AdminLookProvider>
                    </PreviewModeProvider>
                </QueryClientProvider>
            </MantineProvider>
        );
        const container = document.body.appendChild(document.createElement('div'));
        container.innerHTML = renderToString(tree);
        expect(isCollapsed(container)).toBe(true);

        // Not ready before the browser has taken over: a click would be lost (F430).
        expect(menuOf(container)).toHaveAttribute('aria-busy', 'true');

        const onRecoverableError = vi.fn();
        const root = await act(async () => hydrateRoot(container, tree, { onRecoverableError }));

        expect(onRecoverableError).not.toHaveBeenCalled();
        expect(isCollapsed(container)).toBe(true);
        expect(menuOf(container)).toHaveAttribute('aria-busy', 'false');
        act(() => root.unmount());
        container.remove();
    });

    it('shows the whole menu in the drawer of a narrow screen even when the menu is collapsed', async () => {
        sidebarState.collapsed = true;
        const restoreViewport = setJsdomScreenSize(375);
        try {
            renderShell(
                <AdminShell>
                    <div>admin-content</div>
                </AdminShell>,
            );
            fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));

            const drawer = await screen.findByRole('dialog');
            expect(isCollapsed(drawer)).toBe(false);
            expect(within(drawer).getByRole('textbox', { name: 'Search', hidden: true })).toBeInTheDocument();
            expect(within(drawer).getByRole('link', { name: 'Users', hidden: true })).toBeInTheDocument();
        } finally {
            restoreViewport();
        }
    });

    it('collapses the menu with Ctrl+B and saves it in the account', async () => {
        const bodies: unknown[] = [];
        server.use(
            http.put('*/api/auth/user/display-settings', async ({ request }) => {
                bodies.push(await request.json());
                return HttpResponse.json(
                    userDataEnvelope({ color_scheme: null, admin: { ...DEFAULT_ADMIN_LOOK, menu_collapsed: true } }),
                );
            }),
        );
        renderShell(
            <AdminShell>
                <div>admin-content</div>
            </AdminShell>,
        );

        fireEvent.keyDown(document.documentElement, { key: 'b', code: 'KeyB', ctrlKey: true });

        await waitFor(() => expect(isCollapsed()).toBe(true));
        await waitFor(() => expect(bodies).toEqual([{ admin: { menu_collapsed: true } }]));
    });

    it('has no drawer in the document while it is closed, and closes it when another screen opens', async () => {
        const restoreViewport = setJsdomScreenSize(375);
        // A new element each time: the same one would not be drawn again.
        const shell = () => (
            <AdminShell>
                <div>admin-content</div>
            </AdminShell>
        );
        const { rerender } = renderShell(shell());
        expect(screen.queryByRole('dialog')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
        expect(await screen.findByRole('dialog')).toBeInTheDocument();
        expect(document.querySelector('[aria-expanded="true"][aria-label="Close navigation"]')).not.toBeNull();

        routeState.pathname = '/admin/groups';
        rerender(shell());

        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(screen.getByRole('button', { name: 'Open navigation' })).toHaveAttribute('aria-expanded', 'false');
        restoreViewport();
    });

    it('starts with the link that skips the menu, and moves the focus to the content on another screen', () => {
        // A new element each time: the same one would not be drawn again.
        const shell = () => (
            <AdminShell>
                <div>admin-content</div>
            </AdminShell>
        );
        const { rerender } = renderShell(shell());
        expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main-content');

        routeState.pathname = '/admin/groups';
        rerender(shell());
        expect(screen.getByText('admin-content').closest('main')).toHaveFocus();
    });
});
