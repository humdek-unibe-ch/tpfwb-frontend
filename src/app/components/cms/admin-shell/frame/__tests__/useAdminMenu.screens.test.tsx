/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The admin menu and its search draw static screens from the screen registry,
 * each entry on its own read permission (rule 4.13). F241: Unused Sections
 * hid behind an asset right; Automation behind an any-of gate.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { PermissionChecker } from '../../../../../../utils/permissions.utils';
import { PERMISSIONS } from '../../../../../../types/auth/jwt-payload.types';
import type { IAdminMenuArea } from '../adminMenu.types';

const auth = vi.hoisted(() => ({ permissions: [] as string[] }));
const pagesState = vi.hoisted(() => ({ isLoading: false }));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
    usePathname: () => '/admin',
}));
vi.mock('../../../../../../hooks/useAuth', async () => {
    const { PermissionChecker: Checker } = await import('../../../../../../utils/permissions.utils');
    return {
        useAuth: () => ({
            hasPermission: (permission: string) => auth.permissions.includes(permission),
            permissionChecker: new Checker(auth.permissions),
        }),
    };
});
vi.mock('../../../../../../hooks/useAdminPages', () => ({
    useAdminPages: () => ({
        pages: [],
        configurationPageLinks: [],
        categorizedSystemPages: { authentication: [], profile: [], errors: [], legal: [], other: [] },
        categorizedRegularPages: { menu: [], footer: [], other: [] },
        isLoading: pagesState.isLoading,
    }),
}));
vi.mock('../../../../../../hooks/useDeletedAdminPages', () => ({
    useDeletedAdminPages: () => ({ deletedPages: [], isLoading: false }),
}));
vi.mock('../../../../../../hooks/useCmsApps', () => ({ useCmsAppsQuery: () => ({ data: [] }) }));
vi.mock('../../../../frontend/plugin-runtime/PluginsProvider', () => ({ usePluginMenuItems: () => [] }));
vi.mock('../../../../frontend/plugin-runtime', () => ({ usePluginMenuItems: () => [] }));
vi.mock('../../../pages/create-page/CreatePage', () => ({ CreatePageModal: () => null }));
vi.mock('../../../cms-apps/CreateCmsAppModal', () => ({ CreateCmsAppModal: () => null }));
vi.mock('../../../pages/page-export-import/PageExportImportModal', () => ({ PageExportImportModal: () => null }));

import { useAdminMenu } from '../useAdminMenu';
import { NavigationSearch } from '../search/NavigationSearch';

let menu: { areas: IAdminMenuArea[]; isBusy: boolean };

/** The menu of a person with these rights, and its search. */
function renderAs(...permissions: string[]): void {
    auth.permissions = permissions;
    function Probe() {
        const { areas, isBusy, searchData, deletedPages } = useAdminMenu();
        menu = { areas, isBusy };
        return <NavigationSearch adminPagesData={searchData} deletedPages={deletedPages} focusToken={0} />;
    }
    renderWithProviders(<Probe />);
}

const menuEntries = () => menu.areas.flatMap((area) => area.groups.flatMap((group) => group.entries));
const menuLabels = () => [...menu.areas.map((area) => area.label), ...menuEntries().map((entry) => entry.label)];
const pagesActions = () => menu.areas.find((area) => area.id === 'pages')?.actions.map((action) => action.label);

async function searchLabels(query: string): Promise<string[]> {
    await userEvent.clear(screen.getByPlaceholderText('Search'));
    await userEvent.type(screen.getByPlaceholderText('Search'), query);
    const results = screen.queryByRole('navigation', { name: 'Search results' });
    if (!results) return [];
    return within(results).queryAllByRole('link').map((a) => a.textContent ?? '');
}

describe('the menu\'s static screens from the registry', () => {
    beforeEach(() => {
        auth.permissions = [];
        pagesState.isLoading = false;
    });

    it('is busy and empty while the page list loads, and ready once it is built (F430)', () => {
        pagesState.isLoading = true;
        renderAs(PERMISSIONS.ADMIN_ACCESS, PERMISSIONS.ADMIN_ACTION_READ);
        expect(menu).toEqual({ areas: [], isBusy: true });

        pagesState.isLoading = false;
        renderAs(PERMISSIONS.ADMIN_ACCESS, PERMISSIONS.ADMIN_ACTION_READ);
        expect(menu.isBusy).toBe(false);
        expect(menuLabels()).toContain('Automation');
    });

    it('offers the pages export / import window only to a holder of its export or create right (F691)', () => {
        renderAs(PERMISSIONS.ADMIN_ACCESS, PERMISSIONS.ADMIN_PAGE_READ);
        // The area itself stays for a reader, also when no page is visible to them.
        expect(pagesActions()).toEqual([]);

        renderAs(PERMISSIONS.ADMIN_ACCESS, PERMISSIONS.ADMIN_PAGE_READ, PERMISSIONS.ADMIN_PAGE_EXPORT);
        expect(pagesActions()).toEqual(['Import / export pages']);
    });

    it('shows Unused Sections in menu and search for a role with only the section read right (F241)', async () => {
        renderAs(PERMISSIONS.ADMIN_ACCESS, PERMISSIONS.ADMIN_SECTION_READ);

        expect(menuLabels()).toEqual(['Dashboard', 'Content', 'Unused Sections']);
        expect(await searchLabels('unused')).toEqual(expect.arrayContaining([expect.stringContaining('Unused Sections')]));
        expect((await searchLabels('assets')).some((l) => l.includes('Assets'))).toBe(false);
    });

    it('shows Assets and not Unused Sections for a role with only the asset read right', async () => {
        renderAs(PERMISSIONS.ADMIN_ACCESS, PERMISSIONS.ADMIN_ASSET_READ);

        expect(menuLabels()).toContain('Assets');
        expect(menuLabels()).not.toContain('Unused Sections');
        expect((await searchLabels('assets')).some((l) => l.includes('Assets'))).toBe(true);
        expect((await searchLabels('unused')).some((l) => l.includes('Unused Sections'))).toBe(false);
    });

    it('shows Scheduled Jobs and Jobs Calendar, not Actions, for a role with only the scheduled job read right', () => {
        renderAs(PERMISSIONS.ADMIN_ACCESS, PERMISSIONS.ADMIN_SCHEDULED_JOB_READ);

        // Translations opens on any one of several read rights; this is none of them.
        expect(menuLabels()).toEqual(['Dashboard', 'Automation', 'Scheduled Jobs', 'Jobs Calendar', 'Needs Attention']);
    });

    it('shows Translations, System texts and Global values, not Languages, for a role with only the text read right', async () => {
        renderAs(PERMISSIONS.ADMIN_ACCESS, PERMISSIONS.ADMIN_TEXT_READ);

        expect(menuLabels()).toEqual(['Dashboard', 'System', 'Translations', 'System texts', 'Global values']);
        expect((await searchLabels('system texts')).some((l) => l.includes('System texts'))).toBe(true);
        expect((await searchLabels('global')).some((l) => l.includes('Global values'))).toBe(true);
        expect((await searchLabels('translations')).some((l) => l.includes('Translations'))).toBe(true);
    });

    it('gives a superuser the same static entries, ids and order as before the registry', () => {
        const all = Object.values(PERMISSIONS);
        renderAs(...all);
        expect(new PermissionChecker(all).canManagePlugins()).toBe(true);

        // Recorded from the menu before the registry (admin holding every permission).
        expect(menuEntries().map((entry) => `${entry.id} ${entry.label}`)).toEqual([
            'cms-apps:index All apps',
            'cms-app-configs:index All apps',
            'menu-pages Web header',
            'footer-pages Web footer',
            'mobile-drawer-pages Mobile drawer',
            'mobile-tabs-pages Mobile tabs',
            'nav:users Users',
            'nav:groups Groups',
            'nav:roles Roles',
            'nav:registration-codes Registration Codes',
            'nav:activity Participant activity',
            'nav:activity_events Activity log',
            'nav:assets Assets',
            'nav:unused-sections Unused Sections',
            'nav:actions Actions',
            'nav:scheduled-jobs Scheduled Jobs',
            'nav:scheduled-jobs-calendar Jobs Calendar',
            'nav:attention Needs Attention',
            'nav:languages Languages',
            'nav:translations Translations',
            'nav:system-texts System texts',
            'nav:global-values Global values',
            'nav:data-browser Data Browser',
            'nav:audit-logs Audit Logs',
            'nav:cache Cache Management',
            'nav:system System Maintenance',
            'nav:push Push apps',
            'nav:plugin-management Plugin Management',
        ]);
    });
});
