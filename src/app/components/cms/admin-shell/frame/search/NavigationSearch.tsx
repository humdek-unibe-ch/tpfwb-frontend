/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { leaveTo } from '../../../../../../utils/leave-guard';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
    TextInput,
    Stack,
    Text,
    Group,
    ActionIcon,
    Box,
    ScrollArea,
    Highlight,
    Kbd,
    Tooltip,
    UnstyledButton,
    VisuallyHidden
} from '@mantine/core';
import { useClickOutside } from '@mantine/hooks';
import { IconSearch, IconX, IconFile, IconSettings, IconUsers, IconDatabase, IconPhoto, IconPlayerPlay, IconFileText, IconLanguage, IconPuzzle, IconCalendar, IconApps, IconMenu2, IconAlertTriangle, IconTool, IconVariable, IconBell, IconActivity, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from './NavigationSearch.module.css';
import { useNavigationStore } from '../../../../../store/navigation.store';
import { useAuth } from '../../../../../../hooks/useAuth';
import { usePluginMenuItems } from '../../../../frontend/plugin-runtime';
import { pageHasMenuMembership } from '../../../../../../utils/admin-navigation-membership';
import type { IAdminPage, INavigationMembershipBadge } from '../../../../../../types/responses/admin/admin.types';
import { ADMIN_SCREENS, canOpenAdminScreen, getAdminScreen, type TAdminMenuScreenId } from '../../../../../../config/admin-screens';
import { DeletedBadge } from '../../../shared/deleted-items';
import { isPlainClick } from '../plainClick';

interface ISearchableItem {
    id: string;
    label: string;
    description?: string;
    href: string;
    icon: React.ReactNode;
    category: string;
    keywords: string[];
    /** Set on a page that is marked deleted. */
    deleted?: { at: string | null };
}

export interface IAdminPageData {
    configurationPageLinks?: Array<{
        keyword: string;
        label: string;
    }>;
    categorizedSystemPages?: {
        authentication: Array<{ keyword: string; label: string; title?: string; }>;
        profile: Array<{ keyword: string; label: string; title?: string; }>;
        errors: Array<{ keyword: string; label: string; title?: string; }>;
        legal: Array<{ keyword: string; label: string; title?: string; }>;
        other: Array<{ keyword: string; label: string; title?: string; }>;
    };
    categorizedRegularPages?: {
        menu: Array<{ keyword: string; label: string; title?: string; children?: Array<{ keyword: string; label: string; title?: string; children?: unknown[]; }>; }>;
        footer: Array<{ keyword: string; label: string; title?: string; children?: Array<{ keyword: string; label: string; title?: string; children?: Array<{ keyword: string; label: string; title?: string; children?: unknown[]; }>; }>; }>;
        other: Array<{ keyword: string; label: string; title?: string; children?: Array<{ keyword: string; label: string; title?: string; children?: Array<{ keyword: string; label: string; title?: string; children?: unknown[]; }>; }>; }>;
    };
    allPages?: Array<{
        keyword: string;
        title?: string;
        /** Titles per language so search matches any translation. */
        titles?: Array<{ language_id: number; title: string }>;
        navigationMembership?: INavigationMembershipBadge[];
        is_system: boolean;
        children?: Array<{
            keyword: string;
            title?: string;
            children?: unknown[];
        }>;
    }>;
}

/** Search-only presentation of a registry screen (label, path, gate come from the registry). */
interface ISearchScreenEntry {
    icon: React.ReactNode;
    category: string;
    keywords: string[];
}

/**
 * Every menu screen of the registry is searchable (workspace rule 12.3). The
 * record is keyed by `TAdminMenuScreenId`, so a screen added to
 * `ADMIN_SCREENS` without an entry here fails `tsc`. Label, path and gate come
 * from the registry; this adds only the icon, category and extra words.
 */
const SEARCH_SCREENS: Record<TAdminMenuScreenId, ISearchScreenEntry> = {
    dashboard: { icon: <IconSettings size={16} />, category: 'Admin', keywords: ['dashboard', 'overview', 'home'] },
    'cms-apps': { icon: <IconApps size={16} />, category: 'Content', keywords: ['cms apps', 'apps', 'app', 'wizard', 'records', 'history'] },
    pages: { icon: <IconFile size={16} />, category: 'Content', keywords: ['pages', 'page', 'content', 'sections', 'history'] },
    menus: { icon: <IconMenu2 size={16} />, category: 'Content', keywords: ['menus', 'menu', 'navigation', 'header', 'footer', 'drawer', 'tabs'] },
    users: { icon: <IconUsers size={16} />, category: 'User Management', keywords: ['users', 'accounts', 'people', 'history', 'registered', 'activated', 'last login', 'test users', 'import', 'export'] },
    groups: { icon: <IconUsers size={16} />, category: 'User Management', keywords: ['groups', 'teams', 'permissions'] },
    roles: { icon: <IconUsers size={16} />, category: 'User Management', keywords: ['roles', 'permissions', 'access'] },
    'registration-codes': { icon: <IconUsers size={16} />, category: 'User Management', keywords: ['registration', 'codes', 'sign up', 'invite', 'history'] },
    activity: { icon: <IconActivity size={16} />, category: 'User Management', keywords: ['activity', 'tracking', 'time on page', 'clicks', 'researchers', 'history'] },
    activity_events: { icon: <IconActivity size={16} />, category: 'User Management', keywords: ['activity', 'log', 'events', 'export', 'csv', 'page views', 'clicks'] },
    assets: { icon: <IconPhoto size={16} />, category: 'Content', keywords: ['assets', 'files', 'media', 'images', 'history'] },
    'unused-sections': { icon: <IconDatabase size={16} />, category: 'Content', keywords: ['unused', 'sections', 'cleanup'] },
    actions: { icon: <IconPlayerPlay size={16} />, category: 'Automation', keywords: ['actions', 'automation', 'triggers'] },
    'scheduled-jobs': { icon: <IconPlayerPlay size={16} />, category: 'Automation', keywords: ['jobs', 'scheduled', 'cron', 'tasks', 'history'] },
    'scheduled-jobs-calendar': { icon: <IconCalendar size={16} />, category: 'Automation', keywords: ['calendar', 'jobs', 'scheduled', 'schedule'] },
    attention: { icon: <IconAlertTriangle size={16} />, category: 'Automation', keywords: ['attention', 'needs attention', 'failed', 'errors', 'problems'] },
    languages: { icon: <IconLanguage size={16} />, category: 'System Tools', keywords: ['languages', 'locale', 'i18n', 'history'] },
    translations: { icon: <IconLanguage size={16} />, category: 'System Tools', keywords: ['translations', 'translation', 'translate', 'missing', 'export', 'import', 'xliff', 'csv', 'i18n'] },
    'system-texts': { icon: <IconFileText size={16} />, category: 'System Tools', keywords: ['system texts', 'texts', 'labels', 'mail texts', 'app texts', 'buttons', 'wording', 'override', 'i18n'] },
    'global-values': { icon: <IconVariable size={16} />, category: 'System Tools', keywords: ['global values', 'globals', 'variables', 'global texts', 'history', 'i18n'] },
    'data-browser': { icon: <IconDatabase size={16} />, category: 'Data Management', keywords: ['data', 'database', 'tables', 'browse', 'history'] },
    'audit-logs': { icon: <IconDatabase size={16} />, category: 'System Tools', keywords: ['audit', 'logs', 'security', 'access', 'monitoring', 'data access'] },
    cache: { icon: <IconDatabase size={16} />, category: 'Configuration', keywords: ['cache', 'performance', 'memory'] },
    system: { icon: <IconTool size={16} />, category: 'System Tools', keywords: ['system', 'maintenance', 'health', 'version'] },
    push: { icon: <IconBell size={16} />, category: 'System Tools', keywords: ['push', 'firebase', 'notifications', 'app key', 'history'] },
};

/** Menu screens in registry order, the system group first (search order breaks score ties). */
const SEARCH_SCREEN_ORDER: TAdminMenuScreenId[] = (() => {
    const menu = ADMIN_SCREENS.filter((s): s is Extract<(typeof ADMIN_SCREENS)[number], { in_menu: true }> => s.in_menu);
    return [
        ...menu.filter((s) => s.group === 'system').map((s) => s.id),
        ...menu.filter((s) => s.group !== 'system').map((s) => s.id),
    ];
})();

interface INavigationSearchProps {
    adminPagesData: IAdminPageData;
    /** Marked-deleted pages; empty without the delete right (D398). */
    deletedPages: IAdminPage[];
    /** 0: leave the cursor alone. Every new number puts it into the field. */
    focusToken: number;
}

/** The one search of the admin: every screen, function and page the person may open (rule 12.3). */
export function NavigationSearch({ adminPagesData, deletedPages, focusToken }: INavigationSearchProps) {
    const [searchQuery, setSearchQuery] = useState('');
    // Dismissal is tracked separately from the query so clicking away or
    // pressing Escape closes the panel without wiping what was typed —
    // focusing or clicking the input opens it again.
    const [isPanelOpen, setIsPanelOpen] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const resultsRef = useRef<HTMLDivElement>(null);
    const clickOutsideRef = useClickOutside(() => setIsPanelOpen(false));
    const router = useRouter();
    const { setActiveItem } = useNavigationStore();
    const { permissionChecker, hasPermission } = useAuth();
    // Plugin-contributed menu items live in the PluginRuntime snapshot.
    // Reading them here (instead of taking another prop) keeps the
    // component's call sites unchanged while still making every
    // installed-and-enabled plugin page reachable via Ctrl-F.
    const pluginMenuItems = usePluginMenuItems();

    useEffect(() => {
        if (focusToken > 0) inputRef.current?.focus();
    }, [focusToken]);

    // Build searchable items from all admin functions and pages
    const searchableItems = useMemo<ISearchableItem[]>(() => {
        const items: ISearchableItem[] = [];

        // Static admin screens come from the screen registry: label, path and
        // gate (its one read permission, F223/F241). Search adds only its own
        // icon, category and keywords.
        const toSearchItems = (ids: TAdminMenuScreenId[]): ISearchableItem[] =>
            ids.flatMap((id) => {
                const screen = getAdminScreen(id);
                if (!canOpenAdminScreen(screen, hasPermission)) return [];
                const entry = SEARCH_SCREENS[id];
                return [{
                    id,
                    label: screen.label,
                    href: screen.path,
                    icon: entry.icon,
                    category: entry.category,
                    keywords: [screen.label.toLowerCase(), ...entry.keywords],
                }];
            });
        const isSystem = (id: TAdminMenuScreenId) => getAdminScreen(id).group === 'system';
        const staticFunctions = toSearchItems(SEARCH_SCREEN_ORDER.filter((id) => !isSystem(id)));
        const systemToolFunctions = toSearchItems(SEARCH_SCREEN_ORDER.filter(isSystem));
        // Plugin Management lives under System Tools — searchable by
        // every word an admin would reach for: plugins, addon, extension,
        // module, marketplace, install, update, uninstall, doctor, safe-mode,
        // surveyjs (so people who only know the use-case still find it).
        if (permissionChecker?.canManagePlugins()) {
            systemToolFunctions.push({
                id: 'plugin-management',
                label: 'Plugin Management',
                href: '/admin/plugins',
                icon: <IconPuzzle size={16} />,
                category: 'System Tools',
                keywords: [
                    'plugin', 'plugins', 'plugin management',
                    'addon', 'add-on', 'extension', 'extensions', 'module', 'modules', 'marketplace',
                    'install', 'install plugin', 'update plugin', 'uninstall',
                    'plugin doctor', 'doctor', 'safe mode', 'safe-mode',
                    'plugin sources', 'plugin operations',
                    'survey', 'surveyjs', 'survey-js', 'history',
                ],
            });
        }

        if (systemToolFunctions.length > 0) {
            items.push(...systemToolFunctions);
        }

        items.push(...staticFunctions);

        // Plugin-contributed menu items (e.g. "Surveys" from the
        // SurveyJS plugin). The PluginRuntime snapshot lists every
        // entry an installed-and-enabled plugin contributed via
        // `register().menuItems`; we gate each one on its declared
        // permission so users see the same set the sidebar shows.
        // Keywords mix the human label, the plugin id, and `plugin`
        // so searching either "surveys" or "surveyjs" hits the row.
        pluginMenuItems
            .filter((mi) => !mi.permission || hasPermission(mi.permission))
            .forEach((mi) => {
                const href = mi.href ?? `/admin/plugins-host/${mi.pluginId}/${mi.key}`;
                const labelLower = mi.label.toLowerCase();
                items.push({
                    id: `plugin-menu-${mi.pluginId}-${mi.key}`,
                    label: mi.label,
                    href,
                    icon: <IconPuzzle size={16} />,
                    category: `Plugin: ${mi.pluginId}`,
                    keywords: [
                        labelLower,
                        mi.key,
                        mi.pluginId,
                        'plugin',
                        'plugins',
                    ].filter(Boolean),
                });
            });

        // Add dynamic pages from adminPagesData
        if (adminPagesData) {
            // Configuration pages
            adminPagesData.configurationPageLinks?.forEach((page) => {
                items.push({
                    id: `config-page-${page.keyword}`,
                    label: page.label,
                    href: `/admin/pages/${page.keyword}`,
                    icon: <IconSettings size={16} />,
                    category: 'Configuration Pages',
                    keywords: [page.label.toLowerCase(), page.keyword, 'configuration', 'config', 'history'].filter(Boolean)
                });
            });

            // System pages
            const addSystemPages = (pages: Array<{ keyword: string; label: string; title?: string; }>, categoryName: string) => {
                pages.forEach((page) => {
                    const displayName = page.title || page.label || page.keyword;
                    items.push({
                        id: `system-${categoryName.toLowerCase()}-${page.keyword}`,
                        label: displayName,
                        href: `/admin/pages/${page.keyword}`,
                        icon: <IconFile size={16} />,
                        category: `System - ${categoryName}`,
                        keywords: [displayName.toLowerCase(), page.keyword, page.label.toLowerCase(), categoryName.toLowerCase()].filter(Boolean)
                    });
                });
            };

            if (adminPagesData.categorizedSystemPages) {
                addSystemPages(adminPagesData.categorizedSystemPages.authentication, 'Authentication');
                addSystemPages(adminPagesData.categorizedSystemPages.profile, 'Profile');
                addSystemPages(adminPagesData.categorizedSystemPages.errors, 'Errors');
                addSystemPages(adminPagesData.categorizedSystemPages.legal, 'Legal');
                addSystemPages(adminPagesData.categorizedSystemPages.other, 'Other');
            }

            // Regular pages (with recursive children support)
            const addRegularPages = (pages: Array<{
                keyword: string;
                label: string;
                title?: string;
                extraTerms?: string[];
                children?: Array<{
                    keyword: string;
                    label: string;
                    title?: string;
                    extraTerms?: string[];
                    children?: unknown[];
                }>;
            }>, categoryName: string) => {
                const addPageAndChildren = (page: {
                    keyword: string;
                    label: string;
                    title?: string;
                    extraTerms?: string[];
                    children?: Array<{
                        keyword: string;
                        label: string;
                        title?: string;
                        extraTerms?: string[];
                        children?: unknown[];
                    }>;
                }, level: number = 0) => {
                    const prefix = level > 0 ? '  '.repeat(level) : '';
                    const displayName = page.title || page.label || page.keyword;
                    // Create more specific keywords - avoid generic terms like 'submenu' and 'child'
                    const specificKeywords = [
                        displayName.toLowerCase(),
                        page.keyword,
                        page.label.toLowerCase(),
                        categoryName.toLowerCase(),
                        // Titles in every CMS language, so a page titled
                        // "Über uns" is found by its title, not just keyword.
                        ...(page.extraTerms ?? []),
                    ];

                    // Only add level-specific keywords for actual submenus (level > 0)
                    if (level > 0) {
                        specificKeywords.push('nested', 'sub');
                    }

                    items.push({
                        id: `page-${categoryName.toLowerCase()}-${page.keyword}-${level}`,
                        label: `${prefix}${displayName}`,
                        href: `/admin/pages/${page.keyword}`,
                        icon: <IconFileText size={16} />,
                        category: `Pages - ${categoryName}`,
                        keywords: specificKeywords.filter(Boolean)
                    });

                    // Recursively add children
                    if (page.children && page.children.length > 0) {
                        page.children.forEach((child) => {
                            if (child && typeof child === 'object' && 'keyword' in child && 'label' in child) {
                                addPageAndChildren(child as {
                                    keyword: string;
                                    label: string;
                                    title?: string;
                                    children?: Array<{
                                        keyword: string;
                                        label: string;
                                        title?: string;
                                        children?: unknown[];
                                    }>;
                                }, level + 1);
                            }
                        });
                    }
                };

                pages.forEach((page) => {
                    addPageAndChildren(page);
                });
            };

            // Use raw pages data if available (includes hierarchy), fallback to categorized
            if (adminPagesData.allPages && adminPagesData.allPages.length > 0) {
                // Convert allPages format to expected format (allPages has title, not label)
                const convertAllPagesToRegularFormat = (pages: typeof adminPagesData.allPages): Array<{
                    keyword: string;
                    label: string;
                    title?: string;
                    extraTerms?: string[];
                    children?: Array<{
                        keyword: string;
                        label: string;
                        title?: string;
                        extraTerms?: string[];
                        children?: unknown[];
                    }>;
                }> => {
                    if (!pages) return [];
                    return pages.map(page => ({
                        keyword: page.keyword,
                        label: page.title || page.keyword, // Use title as label for display
                        title: page.title,
                        extraTerms: (page.titles ?? []).map(t => t.title.toLowerCase()),
                        children: page.children ? convertAllPagesToRegularFormat(page.children as typeof adminPagesData.allPages) : undefined
                    }));
                };

                // Get configuration keywords to exclude them from regular pages
                const configurationKeywords = new Set(adminPagesData.configurationPageLinks?.map(p => p.keyword) || []);

                // Filter menu pages from raw data (preserves hierarchy)
                const menuPages = convertAllPagesToRegularFormat(
                    adminPagesData.allPages.filter((page) =>
                        pageHasMenuMembership(page.navigationMembership, 'web_header') && !page.is_system &&
                        !configurationKeywords.has(page.keyword)
                    )
                );
                const footerPages = convertAllPagesToRegularFormat(
                    adminPagesData.allPages.filter((page) =>
                        pageHasMenuMembership(page.navigationMembership, 'web_footer') && !page.is_system &&
                        !configurationKeywords.has(page.keyword)
                    )
                );
                const otherPages = convertAllPagesToRegularFormat(
                    adminPagesData.allPages.filter((page) =>
                        !pageHasMenuMembership(page.navigationMembership, 'web_header') &&
                        !pageHasMenuMembership(page.navigationMembership, 'web_footer') &&
                        !page.is_system &&
                        !configurationKeywords.has(page.keyword)
                    )
                );

                if (menuPages.length > 0) addRegularPages(menuPages, 'Menu');
                if (footerPages.length > 0) addRegularPages(footerPages, 'Footer');
                if (otherPages.length > 0) addRegularPages(otherPages, 'Other');
            } else if (adminPagesData.categorizedRegularPages) {
                // Fallback to categorized data (flat structure)
                if (adminPagesData.categorizedRegularPages.menu) {
                    addRegularPages(adminPagesData.categorizedRegularPages.menu, 'Menu');
                }
                if (adminPagesData.categorizedRegularPages.footer) {
                    addRegularPages(adminPagesData.categorizedRegularPages.footer, 'Footer');
                }
                if (adminPagesData.categorizedRegularPages.other) {
                    addRegularPages(adminPagesData.categorizedRegularPages.other, 'Other');
                }
            }
        }

        // Last, so a deleted page stands after live hits of the same score.
        deletedPages.forEach((page) => {
            items.push({
                id: `deleted-page-${page.id_pages}`,
                label: page.title || page.keyword,
                href: `/admin/pages/${page.keyword}`,
                icon: <IconTrash size={16} />,
                category: 'Deleted page',
                keywords: [page.keyword, ...(page.titles ?? []).map((t) => t.title.toLowerCase())],
                deleted: { at: page.deleted_at ?? null },
            });
        });

        return items;
    }, [adminPagesData, deletedPages, permissionChecker, pluginMenuItems, hasPermission]);

    // Filter items based on search query with improved ranking
    const filteredItems = useMemo(() => {
        if (!searchQuery.trim()) return [];

        const query = searchQuery.toLowerCase().trim();

        // Score items based on match quality
        const scoredItems = searchableItems.map(item => {
            let score = 0;
            const label = item.label.toLowerCase();
            const category = item.category.toLowerCase();

            // Exact label match gets highest score
            if (label === query) score += 100;
            // Label starts with query gets high score
            else if (label.startsWith(query)) score += 50;
            // Label contains query gets medium score
            else if (label.includes(query)) score += 25;

            // Category match gets lower score
            if (category.includes(query)) score += 10;

            // Keyword matches get varying scores
            item.keywords.forEach(keyword => {
                if (keyword && typeof keyword === 'string') {
                    const keywordLower = keyword.toLowerCase();

                    // Special handling for generic terms - only match if they're specific
                    if (['sub', 'nested'].includes(keywordLower) && !query.startsWith(keywordLower)) {
                        return; // Skip generic level keywords unless specifically searched
                    }

                    if (keywordLower === query) score += 30;
                    else if (keywordLower.startsWith(query)) score += 15;
                    else if (keywordLower.includes(query)) score += 5;
                }
            });

            return { item, score };
        }).filter(({ score }) => score > 0);

        // Sort by score (highest first) and limit results
        return scoredItems
            .sort((a, b) => b.score - a.score)
            .slice(0, 10)
            .map(({ item }) => item);
    }, [searchableItems, searchQuery]);

    const close = () => {
        setSearchQuery('');
        setIsPanelOpen(false);
    };

    const openItem = (item: ISearchableItem) => {
        close();
        leaveTo(() => {
            setActiveItem(item.href);
            router.push(item.href);
        });
    };

    const handleItemClick = (item: ISearchableItem, e: React.MouseEvent<HTMLAnchorElement>) => {
        // Results are links: new-tab / new-window clicks are the browser's.
        if (!isPlainClick(e)) {
            close();
            return;
        }
        e.preventDefault();
        openItem(item);
    };

    /** Arrow keys walk from the field through the results and back. */
    const moveFocus = (step: 1 | -1) => {
        const stops: HTMLElement[] = Array.from(resultsRef.current?.querySelectorAll('a') ?? []);
        if (inputRef.current) stops.unshift(inputRef.current);
        const current = stops.findIndex((stop) => stop === document.activeElement);
        stops[Math.min(Math.max(current + step, 0), stops.length - 1)]?.focus();
    };

    const handleKeys = (event: React.KeyboardEvent) => {
        if (!isPanelVisible) return;
        if (event.key === 'Escape') {
            // Stop the drawer / any parent overlay from also reacting; Escape here means "close the results".
            event.stopPropagation();
            setIsPanelOpen(false);
            inputRef.current?.focus();
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            moveFocus(event.key === 'ArrowDown' ? 1 : -1);
        } else if (event.key === 'Enter' && event.target === inputRef.current && filteredItems.length > 0) {
            event.preventDefault();
            openItem(filteredItems[0]);
        }
    };

    const clearSearch = () => {
        setSearchQuery('');
        setIsPanelOpen(false);
        inputRef.current?.focus();
    };

    const isPanelVisible = Boolean(searchQuery) && isPanelOpen;
    const resultStatus = !searchQuery
        ? ''
        : filteredItems.length === 0
            ? 'No results'
            : `${filteredItems.length} ${filteredItems.length === 1 ? 'result' : 'results'}`;

    return (
        <Box className={styles.root} ref={clickOutsideRef} onKeyDown={handleKeys}>
            {/* Always mounted so result-count changes are announced. */}
            <VisuallyHidden role="status" aria-live="polite">
                {resultStatus}
            </VisuallyHidden>
            <Tooltip label="Search all screens and pages (Ctrl+K)" openDelay={400} position="top-start" disabled={Boolean(searchQuery)}>
                <TextInput
                    aria-keyshortcuts="Control+K Meta+K"
                    aria-label="Search"
                    ref={inputRef}
                    placeholder="Search"
                    value={searchQuery}
                    onChange={(event) => {
                        setSearchQuery(event.currentTarget.value);
                        setIsPanelOpen(true);
                    }}
                    onFocus={() => setIsPanelOpen(true)}
                    // Escape leaves focus on the input, so a plain click (which
                    // fires no new focus event) must reopen the results too.
                    onClick={() => setIsPanelOpen(true)}
                    leftSection={<IconSearch size={16} stroke={1.6} />}
                    rightSectionWidth={searchQuery ? undefined : 58}
                    rightSectionPointerEvents={searchQuery ? 'all' : 'none'}
                    rightSection={
                        searchQuery ? (
                            <ActionIcon onClick={clearSearch} aria-label="Clear search">
                                <IconX size={14} />
                            </ActionIcon>
                        ) : (
                            <Kbd size="xs" className={styles.keys}>Ctrl K</Kbd>
                        )
                    }
                    // Autofill / form-helper extensions (SharkID, 1Password,
                    // Bitwarden, Dashlane, …) decorate <input> elements with
                    // custom data-* attributes (e.g. `data-sharkid`) before
                    // React hydrates, producing a hydration mismatch warning.
                    // Suppressing the check on this single input keeps strict
                    // hydration everywhere else.
                    suppressHydrationWarning
                />
            </Tooltip>

            {isPanelVisible && (
                <Box className={styles.panel}>
                    {filteredItems.length > 0 ? (
                            <ScrollArea.Autosize mah={360} type="auto" scrollbars="y" viewportRef={resultsRef}>
                                <Stack gap={2} className={styles.panelList} component="nav" aria-label="Search results">
                                    {filteredItems.map((item, index) => (
                                        <UnstyledButton
                                            key={item.id}
                                            component={Link}
                                            href={item.href}
                                            onClick={(e: React.MouseEvent<HTMLAnchorElement>) => handleItemClick(item, e)}
                                            onAuxClick={(e: React.MouseEvent<HTMLAnchorElement>) => handleItemClick(item, e)}
                                            className={styles.searchItem}
                                            data-first={index === 0 || undefined}
                                            data-deleted={item.deleted ? true : undefined}
                                        >
                                            <Group gap="sm" wrap="nowrap">
                                                <Box className={styles.searchItemIcon}>{item.icon}</Box>
                                                <Box className={styles.searchItemText}>
                                                    <Text size="sm" fw={500} truncate>
                                                        <Highlight highlight={searchQuery} component="span">
                                                            {item.label}
                                                        </Highlight>
                                                    </Text>
                                                    <Text size="xs" truncate className={styles.searchItemCategory}>
                                                        {item.category}
                                                    </Text>
                                                </Box>
                                                {item.deleted && <DeletedBadge deletedAt={item.deleted.at} />}
                                            </Group>
                                        </UnstyledButton>
                                    ))}
                                </Stack>
                            </ScrollArea.Autosize>
                    ) : (
                        <Box className={styles.emptyState}>
                            <IconSearch size={20} stroke={1.5} className={styles.emptyStateIcon} />
                            <Text size="sm" fw={500}>
                                No results
                            </Text>
                            <Text size="xs" c="dimmed" truncate>
                                Nothing matches &quot;{searchQuery}&quot;
                            </Text>
                        </Box>
                    )}
                </Box>
            )}
        </Box>
    );
}
