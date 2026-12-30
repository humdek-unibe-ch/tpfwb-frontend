/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * What the server reads for an admin screen before it draws it, so the first picture is the finished one (rule 12.10).
 *
 * Each function fills the cache entries the screen's own hooks read, under the same keys and in the same shape
 * (`__tests__/admin-preload.test.ts` compares the keys). A read that is refused or fails is left out: the hook then
 * asks for it as before. Wrap the screen in `<HydrationBoundary state={await preload…()}>`; nothing ABOVE that
 * boundary may read one of these keys, or React Query puts the data in only after the first picture.
 */
import { dehydrate, type DehydratedState, type QueryKey } from '@tanstack/react-query';
import { createLoader, type SearchParams } from 'nuqs/server';
import { USERS_ADDRESS, usersListParams } from '../../config/admin-first-read';
import { REACT_QUERY_CONFIG } from '../../config/react-query.config';
import { getQueryClient } from '../../providers/query-client';
import type { IAdminPage } from '../../types/responses/admin/admin.types';
import { getAdminDataSSR, getAdminPagesSSR, unwrapSsrList } from './server-fetch';

const { QUERY_KEYS } = REACT_QUERY_CONFIG;

interface IRead {
    key: QueryKey;
    path: string;
    /** Turns the answer into what the hook keeps. */
    shape?: (data: Record<string, unknown>) => unknown;
}

async function readAll(reads: IRead[]): Promise<DehydratedState> {
    const queryClient = getQueryClient();
    await Promise.all(
        reads.map(async ({ key, path, shape }) => {
            const data = await getAdminDataSSR<Record<string, unknown>>(path);
            if (data !== null) queryClient.setQueryData(key, shape ? shape(data) : data);
        }),
    );
    return dehydrate(queryClient);
}

/** The page editor: the page, its sections, its versions and state, and the open section. */
export async function preloadPageEditor(keyword: string | null, open: 'page' | number | null): Promise<DehydratedState> {
    const pages = keyword ? (unwrapSsrList(await getAdminPagesSSR()) as IAdminPage[]) : [];
    const page = pages.find((candidate) => candidate.keyword === keyword);
    if (!page) return readAll([]);

    const id = page.id_pages;
    const path = `/admin/pages/${id}`;
    const reads: IRead[] = [{ key: QUERY_KEYS.PAGE_FIELDS(id), path }];
    if (!page.is_settings) {
        reads.push(
            { key: QUERY_KEYS.PAGE_SECTIONS(id), path: `${path}/sections`, shape: ({ sections }) => ({ sections, page_id: id }) },
            { key: [...QUERY_KEYS.PAGE_VERSIONS(id), undefined], path: `${path}/versions` },
            { key: QUERY_KEYS.UNPUBLISHED_CHANGES(id), path: `${path}/versions/has-changes` },
        );
        if (typeof open === 'number') {
            reads.push({ key: QUERY_KEYS.SECTION_DETAILS(id, open), path: `${path}/sections/${open}` });
        }
    }
    return readAll(reads);
}

/**
 * The Users list as it opens at an address: its rows and the counts. With a search (`s`) only the counts: the text of
 * the search lives in the tab (D414), so the browser asks for the rows itself.
 */
export async function preloadUsers(searchParams: SearchParams): Promise<DehydratedState> {
    const params = usersListParams(createLoader(USERS_ADDRESS)(searchParams));
    const reads: IRead[] = [
        { key: ['users', 'stats', params.test_users], path: `/admin/users/stats?test_users=${params.test_users}` },
    ];
    if (!searchParams.s) {
        const query = new URLSearchParams(
            Object.entries(params).flatMap(([name, value]) => (value ? [[name, String(value)]] : [])),
        );
        reads.push({ key: ['users', 'list', params], path: `/admin/users?${query.toString()}` });
    }
    return readAll(reads);
}
