/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { PERMISSIONS } from '../../../../../../types/auth/jwt-payload.types';
import type { IAdminPage } from '../../../../../../types/responses/admin/admin.types';
import type { IAdminMenuArea, IAdminMenuEntry } from '../adminMenu.types';

const state = vi.hoisted(() => ({
    permissions: new Set<string>(),
    pages: [] as unknown[],
    deletedPages: [] as unknown[],
}));

vi.mock('../../../../../../hooks/useAuth', async () => {
    const { PermissionChecker } = await import('../../../../../../utils/permissions.utils');
    return {
        useAuth: () => ({
            hasPermission: (permission: string) => state.permissions.has(permission),
            permissionChecker: new PermissionChecker(Array.from(state.permissions)),
        }),
    };
});
vi.mock('../../../../../../hooks/useAdminPages', () => ({
    useAdminPages: () => ({
        pages: state.pages,
        configurationPageLinks: [{ keyword: 'mail-settings', label: 'mail-settings' }],
        // `login` stands in two categories, as a keyword with two of the words does.
        categorizedSystemPages: {
            authentication: [{ keyword: 'login' }], profile: [{ keyword: 'login' }], errors: [], legal: [], other: [{ keyword: 'no-access' }],
        },
        categorizedRegularPages: { menu: [], footer: [], other: [] },
        isLoading: false,
    }),
}));
vi.mock('../../../../../../hooks/useDeletedAdminPages', () => ({
    useDeletedAdminPages: () => ({ deletedPages: state.deletedPages, isLoading: false }),
}));
vi.mock('../../../../../../hooks/useCmsApps', () => ({
    useCmsAppsQuery: () => ({
        data: [
            { id: 1, slug: 'news', name: 'News', cms_list_keyword: 'cms-news' },
            { id: 2, slug: 'team', name: 'Team members', cms_list_keyword: null, id_cms_list_page: null },
        ],
    }),
}));
vi.mock('../../../../frontend/plugin-runtime/PluginsProvider', () => ({
    usePluginMenuItems: () => [{ pluginId: 'survey-js', key: 'surveys', label: 'Surveys', permission: 'survey.read' }],
}));
vi.mock('../../../pages/create-page/CreatePage', () => ({
    CreatePageModal: ({ opened }: { opened: boolean }) => (opened ? <div>create page dialog</div> : null),
}));
vi.mock('../../../cms-apps/CreateCmsAppModal', () => ({
    CreateCmsAppModal: ({ opened }: { opened: boolean }) => (opened ? <div>create app dialog</div> : null),
}));
vi.mock('../../../pages/page-export-import/PageExportImportModal', () => ({
    PageExportImportModal: ({ opened, initialTab = 'export' }: { opened: boolean; initialTab?: string }) =>
        opened ? <div>pages dialog, {initialTab}</div> : null,
}));

import { useAdminMenu } from '../useAdminMenu';

const ALL_RIGHTS = [...Object.values(PERMISSIONS), 'survey.read'];

function page(id: number, keyword: string, more: Partial<IAdminPage> = {}): Partial<IAdminPage> {
    return { id_pages: id, keyword, id_parent_page: null, is_system: false, is_settings: false, ...more };
}

const flat = (entries: IAdminMenuEntry[]): IAdminMenuEntry[] => entries.flatMap((entry) => [entry, ...flat(entry.children ?? [])]);

/** Every id of the menu: areas, their entries and actions. */
function idsOf(areas: IAdminMenuArea[]): string[] {
    return areas.flatMap((area) => [
        area.id,
        ...area.actions.map((action) => action.id),
        ...area.groups.flatMap((group) => flat(group.entries).map((entry) => entry.id)),
    ]);
}

function menuWithout(...missing: string[]): IAdminMenuArea[] {
    state.permissions = new Set(ALL_RIGHTS.filter((right) => !missing.includes(right)));
    return renderHook(() => useAdminMenu()).result.current.areas;
}

const areaOf = (areas: IAdminMenuArea[], id: string) => areas.find((area) => area.id === id);

describe('useAdminMenu', () => {
    beforeEach(() => {
        state.pages = [
            page(3, 'study-info'),
            page(1, 'consent', { id_parent_page: 3 }),
            page(2, 'contact'),
            page(4, 'login', { is_system: true }),
            page(5, 'mail-settings', { is_settings: true }),
            page(6, 'cms-news', { page_surface: 'cms' }),
        ];
        state.deletedPages = [page(9, 'diary-old', { deleted_at: '2026-01-01T00:00:00Z' })];
    });

    it('shows every area in order', () => {
        const areas = menuWithout();
        expect(areas.map((area) => area.id)).toEqual([
            'dashboard', 'cms-apps', 'app-configs', 'pages', 'menus', 'users', 'content', 'automation', 'system',
        ]);
        expect(areas.map((area) => area.href)).toEqual([
            '/admin', '/admin/cms-apps', '/admin/cms-apps', null, '/admin/navigation?menu=web_header',
            '/admin/users', '/admin/assets', '/admin/actions', '/admin/languages',
        ]);
    });

    it('lists each app with its content, and with its structure under App configs', () => {
        const areas = menuWithout();
        const hrefs = (id: string) => areaOf(areas, id)?.groups[0].entries.map((entry) => [entry.label, entry.href]);
        // Team members has no list page, so there is no content to open.
        expect(hrefs('cms-apps')).toEqual([['All apps', '/admin/cms-apps'], ['News', '/admin/cms-apps/news/content']]);
        expect(hrefs('app-configs')).toEqual([
            ['All apps', '/admin/cms-apps'], ['News', '/admin/cms-apps/news'], ['Team members', '/admin/cms-apps/team'],
        ]);
    });

    it('groups the pages: content nested by keyword, system once each, configuration, deleted closed at the end', () => {
        const groups = areaOf(menuWithout(), 'pages')?.groups ?? [];
        expect(groups.map((group) => [group.label, group.startsClosed ?? false])).toEqual([
            ['Content Pages', false], ['System Pages', true], ['Configuration', true], ['Deleted pages', true],
        ]);
        expect(groups[0].entries.map((entry) => entry.label)).toEqual(['contact', 'study-info']);
        expect(groups[0].entries[1].children?.map((entry) => entry.label)).toEqual(['consent']);
        expect(groups[1].entries.map((entry) => entry.id)).toEqual(['system:login', 'system:no-access']);
        expect(groups[2].entries.map((entry) => entry.href)).toEqual(['/admin/pages/mail-settings']);
        expect(groups[3].entries).toMatchObject([{ href: '/admin/pages/diary-old', deletedAt: '2026-01-01T00:00:00Z' }]);
    });

    it('has no group of deleted pages without one, and says so when there is no content page', () => {
        state.deletedPages = [];
        state.pages = [];
        const groups = areaOf(menuWithout(), 'pages')?.groups ?? [];
        expect(groups.map((group) => group.id)).toEqual(['content-pages', 'system-pages', 'configuration']);
        expect(groups[0]).toMatchObject({ entries: [], emptyText: 'No pages yet' });
    });

    // One row per function of `screen.md`; the ids that go with the right, and nothing else.
    it.each<[string, string[], string[]]>([
        ['FN2, FN5: CMS apps', [PERMISSIONS.ADMIN_CMS_APP_READ], [
            'cms-apps', 'create-cms-app', 'cms-apps-import-template', 'cms-apps:index', 'cms-app-content:1',
            'app-configs', 'cms-app-configs:index', 'cms-app-config:1', 'cms-app-config:2',
        ]],
        ['FN3: create a CMS app', [PERMISSIONS.ADMIN_CMS_APP_CREATE], ['create-cms-app']],
        ['FN4, FN9: import a template, create a page', [PERMISSIONS.ADMIN_PAGE_CREATE], ['cms-apps-import-template', 'create-page']],
        ['FN6, FN7, FN8, FN11: read pages', [PERMISSIONS.ADMIN_PAGE_READ], [
            'pages-export-import', 'content:2', 'content:3', 'content:1', 'system:login', 'system:no-access', 'config:mail-settings', 'deleted:9',
        ]],
        ['FN10: import or export pages', [PERMISSIONS.ADMIN_PAGE_EXPORT, PERMISSIONS.ADMIN_PAGE_CREATE], [
            'cms-apps-import-template', 'create-page', 'pages-export-import',
        ]],
        ['FN12, FN13: menus', [PERMISSIONS.ADMIN_NAVIGATION_READ], [
            'menus', 'open-menu-builder', 'menu-pages', 'footer-pages', 'mobile-drawer-pages', 'mobile-tabs-pages',
        ]],
        ['FN14: Users', [PERMISSIONS.ADMIN_USER_READ], ['nav:users']],
        ['FN14: Assets', [PERMISSIONS.ADMIN_ASSET_READ], ['nav:assets']],
        ['FN14: Actions', [PERMISSIONS.ADMIN_ACTION_READ], ['nav:actions']],
        ['FN14: Audit Logs', [PERMISSIONS.ADMIN_AUDIT_READ], ['nav:audit-logs']],
        ['FN15: plugins', [PERMISSIONS.ADMIN_PLUGINS_MANAGE, PERMISSIONS.ADMIN_PLUGINS_EXECUTE, PERMISSIONS.ADMIN_PLUGINS_PURGE], ['nav:plugin-management']],
        ['FN16: a plugin\'s entry', ['survey.read'], ['plugin:survey-js:surveys']],
    ])('leaves out what the person may not do: %s', (_name, rights, gone) => {
        const all = idsOf(menuWithout());
        const left = idsOf(menuWithout(...rights));
        expect(all.filter((id) => !left.includes(id)).sort()).toEqual([...gone].sort());
        expect(left.filter((id) => !all.includes(id))).toEqual([]);
    });

    it('keeps the plugin entries in a group of their own at the end of System', () => {
        const groups = areaOf(menuWithout(), 'system')?.groups ?? [];
        expect(groups.map((group) => group.label)).toEqual([null, 'Plugins']);
        expect(groups[1].entries).toMatchObject([{ label: 'Surveys', href: '/admin/plugins-host/survey-js/surveys' }]);
    });

    it.each([
        ['create-page', 'create page dialog'],
        ['create-cms-app', 'create app dialog'],
        ['pages-export-import', 'pages dialog, export'],
        ['cms-apps-import-template', 'pages dialog, examples'],
    ])('the action %s opens its dialog', (id, text) => {
        state.permissions = new Set(ALL_RIGHTS);
        let menu: ReturnType<typeof useAdminMenu> | undefined;
        function Probe() {
            menu = useAdminMenu();
            return menu.dialogs;
        }
        renderWithProviders(<Probe />);
        expect(screen.queryByText(text)).toBeNull();
        act(() => menu?.areas.flatMap((area) => area.actions).find((action) => action.id === id)?.onClick?.());
        expect(screen.getByText(text)).toBeInTheDocument();
    });
});
