/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { createTestQueryClient } from '../../test-utils/renderWithProviders';
import { PERMISSIONS } from '../../types/auth/jwt-payload.types';
import type { IAdminPage } from '../../types/responses/admin/admin.types';

const hoisted = vi.hoisted(() => ({
    getAdminPages: vi.fn(async (_params?: { deleted?: string }): Promise<IAdminPage[]> => []),
    held: new Set<string>(),
}));

vi.mock('../useAuth', () => ({
    useAuth: () => ({
        isAuthenticated: true,
        user: { id: '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b00' },
        hasPermission: (permission: string) => hoisted.held.has(permission),
    }),
}));

vi.mock('../../api/admin', () => ({
    AdminApi: {
        getAdminPages: (params?: { deleted?: string }) => hoisted.getAdminPages(params),
    },
}));

import { useAdminPages } from '../useAdminPages';
import { useDeletedAdminPages } from '../useDeletedAdminPages';
import { useSelectedAdminPage } from '../useSelectedAdminPage';

function Wrapper({ children }: { children: ReactNode }) {
    const [client] = useState(createTestQueryClient);
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function page(overrides: Partial<IAdminPage> & { id_pages: number; keyword: string }): IAdminPage {
    return {
        url: `/${overrides.keyword}`,
        id_parent_page: null,
        is_headless: false,
        is_open_access: true,
        id_page_access_types: 1,
        id_page_types: 1,
        is_system: false,
        is_settings: false,
        crud: 15,
        menu_eligible: true,
        title: overrides.keyword,
        ...overrides,
    };
}

const HOME = page({ id_pages: 1, keyword: 'home' });
const OLD_HOME = page({ id_pages: 2, keyword: 'old-home', deleted_at: '2026-01-01T00:00:00Z', can_delete: true });

/** The `deleted` filters asked for, in order (`undefined`: the live list). */
const askedFilters = () => hoisted.getAdminPages.mock.calls.map(([params]) => params?.deleted);

describe('deleted admin pages (D398)', () => {
    beforeEach(() => {
        hoisted.getAdminPages.mockClear();
        hoisted.getAdminPages.mockImplementation(async (params) => (params?.deleted === 'only' ? [OLD_HOME] : [HOME]));
        hoisted.held = new Set([PERMISSIONS.ADMIN_PAGE_READ, PERMISSIONS.ADMIN_PAGE_DELETE]);
    });

    it('the page list asks for the live pages only', async () => {
        const { result } = renderHook(() => useAdminPages(), { wrapper: Wrapper });
        await waitFor(() => expect(result.current.pages).toEqual([HOME]));
        expect(hoisted.getAdminPages.mock.calls).toEqual([[{}]]);
    });

    it('a holder of the delete right gets the deleted pages from a request of their own', async () => {
        const { result } = renderHook(() => useDeletedAdminPages(), { wrapper: Wrapper });
        expect(result.current.isLoading).toBe(true);
        await waitFor(() => expect(result.current.deletedPages).toEqual([OLD_HOME]));
        expect(askedFilters()).toEqual(['only']);
    });

    it.each([
        ['the delete right', PERMISSIONS.ADMIN_PAGE_DELETE],
        ['the read right of the pages', PERMISSIONS.ADMIN_PAGE_READ],
    ])('without %s no deleted page is asked for', async (_name, missing) => {
        hoisted.held.delete(missing);
        const { result } = renderHook(() => ({ live: useAdminPages(), deleted: useDeletedAdminPages() }), { wrapper: Wrapper });
        await waitFor(() => expect(result.current.live.pages).toEqual([HOME]));
        expect(result.current.deleted).toEqual({ deletedPages: [], isLoading: false });
        expect(askedFilters()).toEqual([undefined]);
    });

    it('a deleted page is still found by its keyword, and it is loading until the second list is there', async () => {
        let answer: (pages: IAdminPage[]) => void = () => undefined;
        hoisted.getAdminPages.mockImplementation((params) =>
            params?.deleted === 'only' ? new Promise((resolve) => { answer = resolve; }) : Promise.resolve([HOME]),
        );
        const { result } = renderHook(
            () => ({ live: useAdminPages(), old: useSelectedAdminPage('old-home'), home: useSelectedAdminPage('home') }),
            { wrapper: Wrapper },
        );
        await waitFor(() => expect(result.current.home.page).toEqual(HOME));
        expect(result.current.home.isLoading).toBe(false);
        expect(result.current.old).toMatchObject({ page: null, isLoading: true });
        act(() => answer([OLD_HOME]));
        await waitFor(() => expect(result.current.old).toMatchObject({ page: OLD_HOME, isLoading: false }));
    });
});

describe('useAdminPages configuration pages', () => {
    beforeEach(() => {
        hoisted.getAdminPages.mockClear();
    });

    it('lists tpfwb-mobile-config next to tpfwb-mail-config when both are settings pages', async () => {
        // Same path the menu and NavigationSearch use: every page with
        // is_settings becomes a configurationPageLink (no keyword allow-list).
        hoisted.getAdminPages.mockResolvedValue([
            {
                id_pages: 10,
                keyword: 'home',
                url: '/',
                id_parent_page: null,
                is_headless: false,
                is_open_access: true,
                id_page_access_types: 1,
                id_page_types: 1,
                is_system: false,
                is_settings: false,
                crud: 15,
                menu_eligible: true,
                title: 'Home',
            },
            {
                id_pages: 94,
                keyword: 'tpfwb-mail-config',
                url: '/tpfwb-mail-config',
                id_parent_page: null,
                is_headless: true,
                is_open_access: false,
                id_page_access_types: 1,
                id_page_types: 7,
                is_system: false,
                is_settings: true,
                crud: 15,
                menu_eligible: true,
                title: 'Mail',
            },
            {
                id_pages: 95,
                keyword: 'tpfwb-mobile-config',
                url: '/tpfwb-mobile-config',
                id_parent_page: null,
                is_headless: true,
                is_open_access: false,
                id_page_access_types: 1,
                id_page_types: 8,
                is_system: false,
                is_settings: true,
                crud: 15,
                menu_eligible: true,
                title: 'Mobile app',
            },
        ]);

        const { result } = renderHook(() => useAdminPages(), { wrapper: Wrapper });

        await waitFor(() => expect(result.current.configurationPageLinks).toHaveLength(2));

        expect(result.current.configurationPageLinks.map((p) => p.keyword)).toEqual([
            'tpfwb-mail-config',
            'tpfwb-mobile-config',
        ]);
        expect(result.current.configurationPageLinks.find((p) => p.keyword === 'tpfwb-mobile-config')).toMatchObject({
            label: 'tpfwb-mobile-config',
            link: '/admin/pages/tpfwb-mobile-config',
        });
    });
});