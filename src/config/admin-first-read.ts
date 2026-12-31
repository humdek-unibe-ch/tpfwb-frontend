/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { parseAsInteger, parseAsNumberLiteral, parseAsStringLiteral, type inferParserType } from 'nuqs/server';
import type { IAnalyticsSummaryParams } from '../api/admin/analytics.api';
import type { TAnalyticsGranularity } from '../types/responses/admin/analytics.types';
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

export const DASHBOARD_DAYS = ['7', '30', '90', '12m', 'all'] as const;

/** Platform, days and Views / Visitors of the Dashboard stand in its address, so a reload and Back keep them. */
export const DASHBOARD_ADDRESS = {
    platform: parseAsStringLiteral(['all', 'web', 'mobile'] as const).withDefault('all'),
    days: parseAsStringLiteral(DASHBOARD_DAYS).withDefault('30'),
    chart: parseAsStringLiteral(['views', 'visitors'] as const).withDefault('views'),
};

export type TDashboardAddress = inferParserType<typeof DASHBOARD_ADDRESS>;

function utcDay(today: string): Date {
    const [year, month, day] = today.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day));
}

function isoDay(date: Date): string {
    return date.toISOString().slice(0, 10);
}

function daysBack(today: string, days: number): string {
    const date = utcDay(today);
    date.setUTCDate(date.getUTCDate() - days);
    return isoDay(date);
}

/**
 * What the Dashboard asks of `GET /admin/analytics/summary` at an address. The ranges are those of today's
 * screen, counted from the UTC day `today` so the server and the browser ask for the same.
 */
export function dashboardSummaryParams(
    address: Pick<TDashboardAddress, 'platform' | 'days'>,
    today: string,
): Required<IAnalyticsSummaryParams> {
    const to = today;
    let from = today;
    let granularity: TAnalyticsGranularity = 'day';
    switch (address.days) {
        case '7':
            from = daysBack(today, 6);
            break;
        case '30':
            from = daysBack(today, 29);
            break;
        case '90':
            from = daysBack(today, 89);
            break;
        case '12m': {
            // The first of the month before going back, so that the 31st does not spill into the next month.
            const date = utcDay(today);
            from = isoDay(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 11, 1)));
            granularity = 'month';
            break;
        }
        case 'all':
            from = '2000-01-01';
            granularity = 'month';
            break;
    }
    return { from, to, granularity, platform: address.platform };
}
