/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { IconFileText } from '@tabler/icons-react';
import type { IAdminMenuArea, IAdminMenuEntry, TAdminMenuAreaId } from '../adminMenu.types';
import { ancestorIds, areaOfPath, indentOf, isCurrentEntry } from '../adminMenu.utils';

function entry(id: string, href: string, children?: IAdminMenuEntry[]): IAdminMenuEntry {
    return { id, label: id, href, icon: IconFileText, children };
}

function area(id: TAdminMenuAreaId, entries: IAdminMenuEntry[]): IAdminMenuArea {
    const groups = entries.length > 0 ? [{ id, label: null, icon: null, entries }] : [];
    return { id, label: id, icon: IconFileText, href: entries[0]?.href ?? '/admin', groups, actions: [] };
}

const webHeader = entry('menu-pages', '/admin/navigation?menu=web_header');
const webFooter = entry('footer-pages', '/admin/navigation?menu=web_footer');
const AREAS: IAdminMenuArea[] = [
    area('dashboard', []),
    area('cms-apps', [entry('all', '/admin/cms-apps'), entry('news', '/admin/cms-apps/news/content')]),
    area('app-configs', [entry('all-configs', '/admin/cms-apps'), entry('news-config', '/admin/cms-apps/news')]),
    area('menus', [webHeader, webFooter]),
    area('users', [entry('users', '/admin/users')]),
    area('system', [entry('plugins', '/admin/plugins'), entry('surveys', '/admin/plugins-host/survey-js/surveys')]),
];

describe('areaOfPath', () => {
    it.each<[string, string, TAdminMenuAreaId]>([
        ['/admin', '', 'dashboard'],
        ['/admin/users', '', 'users'],
        ['/admin/users/12/timeline', '', 'users'],
        ['/admin/pages/home/123', '', 'pages'],
        ['/admin/preview/home', '', 'pages'],
        ['/admin/navigation', '?menu=web_footer', 'menus'],
        ['/admin/plugins-host/survey-js/surveys', '', 'system'],
        ['/admin/cms-apps', '', 'cms-apps'],
        ['/admin/cms-apps/news', '', 'app-configs'],
        ['/admin/cms-apps/news/content/form', '', 'cms-apps'],
        ['/admin/something-else', '', 'dashboard'],
    ])('knows the area of a screen: %s%s is in %s', (pathname, search, expected) => {
        expect(areaOfPath(AREAS, pathname, search)).toBe(expected);
    });
});

describe('isCurrentEntry', () => {
    it('marks the menu the address names, and Web header when it names none', () => {
        expect(isCurrentEntry(webFooter, '/admin/navigation', '?menu=web_footer')).toBe(true);
        expect(isCurrentEntry(webHeader, '/admin/navigation', '?menu=web_footer')).toBe(false);
        expect(isCurrentEntry(webHeader, '/admin/navigation', '')).toBe(true);
        expect(isCurrentEntry(webFooter, '/admin/navigation', '')).toBe(false);
    });

    it('marks a page also while one of its sections is open, but not a page whose name starts the same', () => {
        const home = entry('content:1', '/admin/pages/home');
        expect(isCurrentEntry(home, '/admin/pages/home/123', '')).toBe(true);
        expect(isCurrentEntry(home, '/admin/pages/home-old', '')).toBe(false);
    });

    it('does not mark a screen while a screen below its address is open', () => {
        expect(isCurrentEntry(entry('jobs', '/admin/scheduled-jobs'), '/admin/scheduled-jobs/calendar', '')).toBe(false);
    });
});

describe('the page tree', () => {
    it('names the entries above one, from the root down', () => {
        const tree = [entry('a', '/a', [entry('b', '/b', [entry('c', '/c')])]), entry('d', '/d')];
        expect(ancestorIds(tree, 'c')).toEqual(['a', 'b']);
        expect(ancestorIds(tree, 'a')).toEqual([]);
        expect(ancestorIds(tree, 'unknown')).toEqual([]);
    });

    it('indents 16 px a level, less from the fourth on', () => {
        expect([0, 1, 2, 3, 4, 5].map(indentOf)).toEqual([22, 38, 54, 70, 80, 90]);
    });
});
