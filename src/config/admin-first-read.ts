/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { parseAsInteger, parseAsNumberLiteral, parseAsStringLiteral, type inferParserType } from 'nuqs/server';
import type { IUsersListParams } from '../types/responses/admin/users.types';

export const USERS_SORTS = [
    'id', 'email', 'name', 'user_name', 'last_login', 'created_at', 'activated_at', 'status', 'user_type',
] as const;

/** The filters, sorting and page of the Users list in its address; a default is left out (D414). */
export const USERS_ADDRESS = {
    status: parseAsStringLiteral(['active', 'invited', 'imported', 'blocked'] as const),
    group: parseAsInteger,
    role: parseAsInteger,
    test: parseAsStringLiteral(['hide', 'show', 'only'] as const).withDefault('hide'),
    size: parseAsNumberLiteral([10, 20, 50, 100] as const).withDefault(20),
    sort: parseAsStringLiteral(USERS_SORTS).withDefault('email'),
    dir: parseAsStringLiteral(['asc', 'desc'] as const).withDefault('asc'),
    page: parseAsInteger.withDefault(1),
};

export type TUsersAddress = inferParserType<typeof USERS_ADDRESS>;

/**
 * What the Users list asks for at an address. The server reads the same before it draws the screen, so the rows are
 * in the first picture (rule 12.10).
 */
export function usersListParams(address: TUsersAddress, search = ''): IUsersListParams {
    return {
        page: Math.max(1, address.page),
        pageSize: address.size,
        search,
        status: address.status ?? undefined,
        id_groups: address.group ?? undefined,
        id_roles: address.role ?? undefined,
        test_users: address.test,
        sort: address.sort,
        sortDirection: address.dir,
    };
}
