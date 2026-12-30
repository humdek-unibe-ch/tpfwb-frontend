/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { hashKey } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const answers = vi.hoisted(() => ({ byPath: {} as Record<string, unknown>, pages: [] as unknown[] }));
vi.mock('../server-fetch', () => ({
    getAdminDataSSR: async (path: string) => answers.byPath[path] ?? null,
    getAdminPagesSSR: async () => ({ data: answers.pages }),
    unwrapSsrList: (raw: { data: unknown[] }) => raw.data,
}));

import { REACT_QUERY_CONFIG } from '../../../config/react-query.config';
import { USER_QUERY_KEYS } from '../../../hooks/useUsers';
import { getQueryClient } from '../../../providers/query-client';
import { preloadPageEditor, preloadUsers } from '../admin-preload';

const { QUERY_KEYS } = REACT_QUERY_CONFIG;

async function entriesOf(preload: () => ReturnType<typeof preloadUsers>) {
    // On the server every call has a client of its own; here it is the browser's one.
    getQueryClient().clear();
    return Object.fromEntries((await preload()).queries.map((query) => [query.queryHash, query.state.data]));
}

describe('what the server reads ahead', () => {
    beforeEach(() => {
        answers.pages = [{ id_pages: 7, keyword: 'home', is_settings: false }];
        answers.byPath = {
            '/admin/pages/7': { page: { id: 7 } },
            '/admin/pages/7/sections': { sections: [{ id: 1 }] },
            '/admin/pages/7/versions': { versions: [] },
            '/admin/pages/7/versions/has-changes': { has_unpublished_changes: false },
            '/admin/pages/7/sections/1': { section: { id: 1 } },
            '/admin/users?page=1&pageSize=20&test_users=hide&sort=email&sortDirection=asc': { users: [] },
            '/admin/users?page=2&pageSize=50&status=active&id_groups=3&test_users=show&sort=name&sortDirection=desc': { users: [{ id: 9 }] },
            '/admin/users/stats?test_users=hide': { total: 3 },
            '/admin/users/stats?test_users=show': { total: 5 },
        };
    });

    it('stands under the keys and in the shape the page editor reads', async () => {
        expect(await entriesOf(() => preloadPageEditor('home', 1))).toEqual({
            [hashKey(QUERY_KEYS.PAGE_FIELDS(7))]: { page: { id: 7 } },
            [hashKey(QUERY_KEYS.PAGE_SECTIONS(7))]: { sections: [{ id: 1 }], page_id: 7 },
            [hashKey([...QUERY_KEYS.PAGE_VERSIONS(7), undefined])]: { versions: [] },
            [hashKey(QUERY_KEYS.UNPUBLISHED_CHANGES(7))]: { has_unpublished_changes: false },
            [hashKey(QUERY_KEYS.SECTION_DETAILS(7, 1))]: { section: { id: 1 } },
        });
    });

    it('stands under the keys the Users list reads', async () => {
        const list = { page: 1, pageSize: 20, search: '', test_users: 'hide', sort: 'email', sortDirection: 'asc' } as const;
        expect(await entriesOf(() => preloadUsers({}))).toEqual({
            [hashKey(USER_QUERY_KEYS.list(list))]: { users: [] },
            [hashKey(USER_QUERY_KEYS.statsOf('hide'))]: { total: 3 },
        });
    });

    it('asks for what the address of the Users list names', async () => {
        const address = { status: 'active', group: '3', test: 'show', size: '50', sort: 'name', dir: 'desc', page: '2' };
        const list = {
            page: 2, pageSize: 50, search: '', status: 'active', id_groups: 3, test_users: 'show', sort: 'name', sortDirection: 'desc',
        } as const;
        expect(await entriesOf(() => preloadUsers(address))).toEqual({
            [hashKey(USER_QUERY_KEYS.list(list))]: { users: [{ id: 9 }] },
            [hashKey(USER_QUERY_KEYS.statsOf('show'))]: { total: 5 },
        });
    });

    it('reads no users ahead while there is a search, whose text only the tab knows', async () => {
        expect(Object.keys(await entriesOf(() => preloadUsers({ s: 'aB3dE6gH' })))).toEqual([hashKey(USER_QUERY_KEYS.statsOf('hide'))]);
    });

    it('leaves out what the server refuses, so the screen asks itself', async () => {
        delete answers.byPath['/admin/pages/7/versions'];
        const entries = await entriesOf(() => preloadPageEditor('home', 'page'));
        expect(Object.keys(entries)).not.toContain(hashKey([...QUERY_KEYS.PAGE_VERSIONS(7), undefined]));
        expect(await entriesOf(() => preloadPageEditor('gone', 'page'))).toEqual({});
    });
});
