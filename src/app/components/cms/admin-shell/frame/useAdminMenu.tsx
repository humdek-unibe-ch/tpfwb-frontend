/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState, type ReactNode } from 'react';
import {
    IconActivity,
    IconAdjustments,
    IconAlertCircle,
    IconApps,
    IconAppWindow,
    IconBellRinging,
    IconBolt,
    IconCalendar,
    IconCalendarTime,
    IconClipboardList,
    IconDashboard,
    IconDatabase,
    IconFileOff,
    IconFiles,
    IconFileText,
    IconLanguage,
    IconLayoutBottombar,
    IconLayoutGrid,
    IconLayoutNavbar,
    IconListDetails,
    IconMenu2,
    IconPhoto,
    IconPlayerPlay,
    IconPlus,
    IconPuzzle,
    IconRefresh,
    IconRoute,
    IconSection,
    IconSettings,
    IconSettingsAutomation,
    IconShieldCheck,
    IconShieldLock,
    IconTable,
    IconTicket,
    IconTool,
    IconTransfer,
    IconTrash,
    IconUser,
    IconUsersGroup,
    IconVariable,
    IconWorld,
    type Icon as TablerIcon,
} from '@tabler/icons-react';
import {
    allowedMenuScreens,
    canOpenAdminScreen,
    getAdminScreen,
    type TAdminMenuScreenId,
    type TAdminScreenGroup,
    type TAdminScreenId,
} from '../../../../../config/admin-screens';
import { useAdminPages } from '../../../../../hooks/useAdminPages';
import { useAuth } from '../../../../../hooks/useAuth';
import { useCmsAppsQuery } from '../../../../../hooks/useCmsApps';
import { useDeletedAdminPages } from '../../../../../hooks/useDeletedAdminPages';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import type { IAdminPage } from '../../../../../types/responses/admin/admin.types';
import { usePluginMenuItems } from '../../../frontend/plugin-runtime/PluginsProvider';
import { cmsAppConfigPath, cmsAppContentPath, isCmsSurfaceAdminPage } from '../../cms-apps/cmsAppPages.utils';
import { CreateCmsAppModal } from '../../cms-apps/CreateCmsAppModal';
import { CreatePageModal } from '../../pages/create-page/CreatePage';
import { PageExportImportModal } from '../../pages/page-export-import/PageExportImportModal';
import type { IAdminMenuAction, IAdminMenuArea, IAdminMenuEntry, IAdminMenuGroup } from './adminMenu.types';
import type { IAdminPageData } from './search/NavigationSearch';

/** The icon of every screen that is an entry; a screen that is an area has the area's. */
const SCREEN_ICONS: Record<Exclude<TAdminMenuScreenId, 'dashboard' | 'cms-apps' | 'pages' | 'menus'>, TablerIcon> = {
    users: IconUser,
    groups: IconUsersGroup,
    roles: IconShieldCheck,
    'registration-codes': IconTicket,
    activity: IconActivity,
    activity_events: IconListDetails,
    assets: IconPhoto,
    'unused-sections': IconSection,
    actions: IconBolt,
    'scheduled-jobs': IconCalendarTime,
    'scheduled-jobs-calendar': IconCalendar,
    attention: IconAlertCircle,
    languages: IconLanguage,
    translations: IconFileText,
    'system-texts': IconListDetails,
    'global-values': IconVariable,
    'data-browser': IconTable,
    'audit-logs': IconClipboardList,
    cache: IconRefresh,
    system: IconTool,
    push: IconBellRinging,
};

const MENU_ENTRIES: IAdminMenuEntry[] = [
    { id: 'menu-pages', label: 'Web header', href: '/admin/navigation?menu=web_header', icon: IconLayoutNavbar },
    { id: 'footer-pages', label: 'Web footer', href: '/admin/navigation?menu=web_footer', icon: IconLayoutBottombar },
    { id: 'mobile-drawer-pages', label: 'Mobile drawer', href: '/admin/navigation?menu=mobile_drawer', icon: IconMenu2 },
    { id: 'mobile-tabs-pages', label: 'Mobile tabs', href: '/admin/navigation?menu=mobile_bottom_tabs', icon: IconLayoutGrid },
];

const byKeyword = (a: IAdminPage, b: IAdminPage): number => a.keyword.localeCompare(b.keyword);

/** The entries of an area that has no named groups. */
function plainGroup(id: string, entries: IAdminMenuEntry[]): IAdminMenuGroup {
    return { id, label: null, icon: null, entries };
}

function pageEntry(id: string, keyword: string, icon: TablerIcon = IconFileText): IAdminMenuEntry {
    return { id, label: keyword, href: `/admin/pages/${keyword}`, icon };
}

/** Child pages stand under their parent; a page whose parent is not a content page stands at the root. */
function contentTree(pages: IAdminPage[]): IAdminMenuEntry[] {
    const ids = new Set(pages.map((page) => page.id_pages));
    const level = (parentId: number | null): IAdminMenuEntry[] =>
        pages
            .filter((page) =>
                parentId === null
                    ? page.id_parent_page === null || !ids.has(page.id_parent_page)
                    : page.id_parent_page === parentId,
            )
            .sort(byKeyword)
            .map((page) => {
                const children = level(page.id_pages);
                const entry = pageEntry(`content:${page.id_pages}`, page.keyword);
                return children.length > 0 ? { ...entry, children } : entry;
            });
    return level(null);
}

/**
 * The one menu list of the admin (D397): every layout, the phone and the search draw from it. An entry or action
 * the person has no right to is not in it (rule 4.14).
 */
export function useAdminMenu(): {
    areas: IAdminMenuArea[];
    /** Rights or pages are still loading: the menu is not built yet. */
    isBusy: boolean;
    /** The dialogs the actions open; to be drawn once. */
    dialogs: ReactNode;
    searchData: IAdminPageData;
    /** Marked-deleted pages; empty without the delete right. */
    deletedPages: IAdminPage[];
} {
    const { pages, configurationPageLinks, categorizedSystemPages, categorizedRegularPages, isLoading } = useAdminPages();
    const { deletedPages } = useDeletedAdminPages();
    const { permissionChecker, hasPermission } = useAuth();
    const pluginMenuItems = usePluginMenuItems();
    const { data: cmsApps } = useCmsAppsQuery({}, permissionChecker?.canReadCmsApps() ?? false);

    const [openDialog, setOpenDialog] = useState<'create-page' | 'create-cms-app' | 'pages-export-import' | 'import-template' | null>(null);
    const closeDialog = () => setOpenDialog(null);

    const searchData = useMemo<IAdminPageData>(
        () => ({
            configurationPageLinks,
            categorizedSystemPages,
            categorizedRegularPages,
            // By keyword and by the titles in every language: the search must find a page by either.
            allPages: pages.map((page) => ({
                keyword: page.keyword,
                title: page.title ?? page.keyword,
                titles: page.titles ?? [],
                navigationMembership: page.navigationMembership ?? [],
                is_system: Boolean(page.is_system),
                children: [],
            })),
        }),
        [configurationPageLinks, categorizedSystemPages, categorizedRegularPages, pages],
    );

    const areas = useMemo<IAdminMenuArea[]>(() => {
        if (isLoading || !permissionChecker) return [];
        const canOpen = (id: TAdminScreenId): boolean => canOpenAdminScreen(getAdminScreen(id), hasPermission);
        const built: IAdminMenuArea[] = [
            { id: 'dashboard', label: 'Dashboard', icon: IconDashboard, href: '/admin', groups: [], actions: [] },
        ];

        // --- CMS Apps: the content of each app; App configs: its structure ---
        if (canOpen('cms-apps')) {
            const apps = cmsApps ?? [];
            const allApps = (id: string): IAdminMenuEntry => ({ id, label: 'All apps', href: '/admin/cms-apps', icon: IconLayoutGrid });
            const actions: IAdminMenuAction[] = [];
            if (permissionChecker.canCreateCmsApps()) {
                const label = 'Create CMS app';
                actions.push({ id: 'create-cms-app', label, shortLabel: label, icon: IconPlus, onClick: () => setOpenDialog('create-cms-app') });
            }
            if (permissionChecker.canCreatePages()) {
                const label = 'Import template';
                actions.push({ id: 'cms-apps-import-template', label, shortLabel: label, icon: IconTransfer, onClick: () => setOpenDialog('import-template') });
            }
            const contentEntries = apps
                .filter((app) => Boolean(app.cms_list_keyword || app.id_cms_list_page))
                .map((app) => ({ id: `cms-app-content:${app.id}`, label: app.name, href: cmsAppContentPath(app.slug), icon: IconAppWindow }));
            const configEntries = apps.map((app) => ({
                id: `cms-app-config:${app.id}`,
                label: app.name,
                href: cmsAppConfigPath(app.slug),
                icon: IconAppWindow,
            }));
            built.push(
                {
                    id: 'cms-apps',
                    label: 'CMS Apps',
                    icon: IconApps,
                    href: '/admin/cms-apps',
                    groups: [plainGroup('cms-apps', [allApps('cms-apps:index'), ...contentEntries])],
                    actions,
                },
                {
                    id: 'app-configs',
                    label: 'App configs',
                    icon: IconSettings,
                    href: '/admin/cms-apps',
                    groups: [plainGroup('app-configs', [allApps('cms-app-configs:index'), ...configEntries])],
                    actions: [],
                },
            );
        }

        // --- Pages -----------------------------------------------------------
        const canReadPages = canOpen('pages');
        const pageActions: IAdminMenuAction[] = [];
        if (permissionChecker.canCreatePages()) {
            pageActions.push({ id: 'create-page', label: 'Create page', shortLabel: 'Create page', icon: IconPlus, onClick: () => setOpenDialog('create-page') });
        }
        // The window shows the tabs the person holds the right for.
        if (canReadPages && (hasPermission(PERMISSIONS.ADMIN_PAGE_EXPORT) || permissionChecker.canCreatePages())) {
            pageActions.push({
                id: 'pages-export-import',
                label: 'Import / export pages',
                shortLabel: 'Import / export',
                icon: IconTransfer,
                onClick: () => setOpenDialog('pages-export-import'),
            });
        }
        const pageGroups: IAdminMenuGroup[] = [];
        if (canReadPages) {
            const configurationKeywords = new Set(configurationPageLinks.map((page) => page.keyword));
            // Every public page, menu members included; the CMS pages of an app live under CMS Apps.
            const contentPages = pages.filter(
                (page) => !isCmsSurfaceAdminPage(page) && !page.is_system && !configurationKeywords.has(page.keyword),
            );
            // A system page listed in two categories appears once.
            const systemKeywords = new Set(
                [
                    ...categorizedSystemPages.authentication,
                    ...categorizedSystemPages.profile,
                    ...categorizedSystemPages.errors,
                    ...categorizedSystemPages.legal,
                    ...categorizedSystemPages.other,
                ].map((page) => page.keyword),
            );
            pageGroups.push({
                id: 'content-pages',
                label: 'Content Pages',
                icon: IconWorld,
                entries: contentTree(contentPages),
                emptyText: 'No pages yet',
            });
            if (systemKeywords.size > 0) {
                pageGroups.push({
                    id: 'system-pages',
                    label: 'System Pages',
                    icon: IconSettingsAutomation,
                    entries: Array.from(systemKeywords, (keyword) => pageEntry(`system:${keyword}`, keyword)),
                    startsClosed: true,
                });
            }
            if (configurationPageLinks.length > 0) {
                pageGroups.push({
                    id: 'configuration',
                    label: 'Configuration',
                    icon: IconAdjustments,
                    entries: configurationPageLinks.map((page) => pageEntry(`config:${page.keyword}`, page.keyword)),
                    startsClosed: true,
                });
            }
            if (deletedPages.length > 0) {
                pageGroups.push({
                    id: 'deleted-pages',
                    label: 'Deleted pages',
                    icon: IconTrash,
                    entries: [...deletedPages].sort(byKeyword).map((page) => ({
                        ...pageEntry(`deleted:${page.id_pages}`, page.keyword, IconFileOff),
                        deletedAt: page.deleted_at ?? undefined,
                    })),
                    startsClosed: true,
                });
            }
        }
        if (pageGroups.length > 0 || pageActions.length > 0) {
            built.push({ id: 'pages', label: 'Pages', icon: IconFiles, href: null, groups: pageGroups, actions: pageActions });
        }

        // --- Menus: each entry opens its tab of the menu builder --------------
        if (canOpen('menus')) {
            const label = 'Open menu builder';
            built.push({
                id: 'menus',
                label: 'Menus',
                icon: IconRoute,
                href: MENU_ENTRIES[0].href,
                groups: [plainGroup('menus', MENU_ENTRIES)],
                actions: [{ id: 'open-menu-builder', label, shortLabel: label, icon: IconRoute, href: '/admin/navigation' }],
            });
        }

        // --- Screens from the registry, each on its own read right (rule 4.13) ---
        const screenEntries = (group: TAdminScreenGroup): IAdminMenuEntry[] =>
            allowedMenuScreens(group, hasPermission).map((screen) => ({
                id: `nav:${screen.id}`,
                label: screen.label,
                href: screen.path,
                icon: SCREEN_ICONS[screen.id as keyof typeof SCREEN_ICONS],
            }));
        const addArea = (id: 'users' | 'content' | 'automation' | 'system', label: string, icon: TablerIcon, groups: IAdminMenuGroup[]) => {
            const filled = groups.filter((group) => group.entries.length > 0);
            if (filled.length > 0) built.push({ id, label, icon, href: filled[0].entries[0].href, groups: filled, actions: [] });
        };
        addArea('users', 'Users & Access', IconShieldLock, [plainGroup('users', screenEntries('users'))]);
        addArea('content', 'Content', IconPhoto, [plainGroup('content', screenEntries('content'))]);
        addArea('automation', 'Automation', IconPlayerPlay, [plainGroup('automation', screenEntries('automation'))]);

        const systemEntries = screenEntries('system');
        if (permissionChecker.canManagePlugins()) {
            systemEntries.push({ id: 'nav:plugin-management', label: 'Plugin Management', href: '/admin/plugins', icon: IconPuzzle });
        }
        const pluginEntries = pluginMenuItems
            .filter((item) => !item.permission || hasPermission(item.permission))
            .sort((a, b) => (a.position?.order ?? 0) - (b.position?.order ?? 0))
            .map((item) => ({
                id: `plugin:${item.pluginId}:${item.key}`,
                label: item.label,
                href: item.href ?? `/admin/plugins-host/${item.pluginId}/${item.key}`,
                icon: IconPuzzle,
            }));
        addArea('system', 'System', IconDatabase, [
            plainGroup('system', systemEntries),
            { id: 'plugins', label: 'Plugins', icon: IconPuzzle, entries: pluginEntries },
        ]);
        return built;
    }, [pages, deletedPages, configurationPageLinks, categorizedSystemPages, isLoading, permissionChecker, pluginMenuItems, hasPermission, cmsApps]);

    const dialogs = (
        <>
            <CreatePageModal opened={openDialog === 'create-page'} onClose={closeDialog} />
            <CreateCmsAppModal opened={openDialog === 'create-cms-app'} onClose={closeDialog} />
            <PageExportImportModal opened={openDialog === 'pages-export-import'} onClose={closeDialog} pages={pages} />
            <PageExportImportModal opened={openDialog === 'import-template'} onClose={closeDialog} pages={pages} initialTab="examples" />
        </>
    );

    return { areas, isBusy: isLoading || !permissionChecker, dialogs, searchData, deletedPages };
}
