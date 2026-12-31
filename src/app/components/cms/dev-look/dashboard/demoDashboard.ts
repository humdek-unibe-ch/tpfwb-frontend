/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/** Made-up numbers of the Dashboard demo. Nothing here is read from a server. */
import type { IAnalyticsSummaryParams } from '../../../../../api/admin/analytics.api';
import type {
    IAnalyticsSeriesPoint,
    IAnalyticsSummary,
    IDashboardToday,
} from '../../../../../types/responses/admin/analytics.types';

export type TDemoDay = 'normal' | 'calm' | 'new' | 'loading' | 'failed';

const TODAY = '2026-12-30';
/** The made-up study began here: all time holds nothing before it. */
const FIRST_DAY = '2025-03-01';


const TOP_PAGES = [
    { page_id: 1, keyword: 'diary', url: '/diary', views: 4210, unique_visitors: 610 },
    { page_id: 2, keyword: 'home', url: '/home', views: 2105, unique_visitors: 540 },
    { page_id: 3, keyword: 'diary-weekly', url: '/diary-weekly', views: 980, unique_visitors: 320 },
    { page_id: 4, keyword: 'diary-info', url: '/diary-info', views: 640, unique_visitors: 210 },
    { page_id: 5, keyword: 'faq', url: '/faq', views: 215, unique_visitors: 90 },
];

const REFERRERS = [
    { host: 'www.university.test', views: 120 },
    { host: 'mail.example.test', views: 64 },
    { host: 'search.example.test', views: 41 },
];

/** 60 letters. */
const LONG_PAGE = 'diary-weekly-questionnaire-about-sleep-mood-and-daily-habits';
const LONG_FACTOR = 1000;

const ALL_STATUSES = {
    done: 80,
    queued: 20,
    running: 6,
    failed: 5,
    skipped: 4,
    cancelled: 4,
    delivery_unknown: 3,
    deleted: 2,
};

export const demoAttention = (day: TDemoDay): number => (day === 'normal' ? 3 : 0);

export function demoToday(day: TDemoDay, withTest: boolean): IDashboardToday {
    const now = (count: number) => (day === 'normal' ? count : 0);
    const test = (count: number) => (withTest ? now(count) : 0);
    const kept = (count: number) => (day === 'normal' || day === 'calm' ? count : 0);
    return {
        date: TODAY,
        scheduled_jobs: {
            due_today: now(124),
            executed_today: now(98),
            by_status: day === 'normal' ? { done: 96, queued: 22, failed: 4, skipped: 2 } : {},
            test_due_today: test(5),
        },
        data: {
            entries_today: now(87),
            users_submitted_today: now(64),
            test_entries_today: test(3),
            total_tables: kept(12),
            total_rows: kept(4310),
        },
        people: { signed_in_today: now(31), test_signed_in_today: test(2) },
        visits: {
            views_today: now(412),
            unique_visitors_today: now(71),
            web_views_today: now(268),
            mobile_views_today: now(144),
        },
    };
}

/** What a person sees who may read jobs but not the numbers. */
export function demoJobsOnly(today: IDashboardToday): IDashboardToday {
    const jobs = today.scheduled_jobs;
    return {
        date: today.date,
        scheduled_jobs:
            jobs.due_today > 0
                ? { ...jobs, due_today: 40, executed_today: 31, by_status: { done: 31, queued: 7, failed: 2 } }
                : jobs,
        data: null,
        people: null,
        visits: null,
    };
}

/** All eight statuses, on a day that has jobs. */
export function demoAllStatuses(today: IDashboardToday): IDashboardToday {
    if (today.scheduled_jobs.due_today === 0) return today;
    return {
        ...today,
        scheduled_jobs: { ...today.scheduled_jobs, due_today: 124, executed_today: 82, by_status: ALL_STATUSES },
    };
}

type TCount = Exclude<keyof IAnalyticsSeriesPoint, 'period'>;
const COUNTS: TCount[] = ['web_views', 'mobile_views', 'web_uniques', 'mobile_uniques'];

const noVisits = (period: string): IAnalyticsSeriesPoint => ({
    period,
    web_views: 0,
    mobile_views: 0,
    web_uniques: 0,
    mobile_uniques: 0,
});

function mapCounts(point: IAnalyticsSeriesPoint, change: (value: number, count: TCount) => number): IAnalyticsSeriesPoint {
    const next = { ...point };
    for (const count of COUNTS) next[count] = change(point[count], count);
    return next;
}

/** A fixed number from 0 to 1 for a day. */
function noise(index: number, salt: number): number {
    const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
    return value - Math.floor(value);
}

/** Web 150 to 270 and mobile 80 to 160 on a weekday, a third less at weekends. */
function rawDay(date: Date, index: number): IAnalyticsSeriesPoint {
    const weekday = date.getUTCDay();
    const cut = weekday === 0 || weekday === 6 ? 2 / 3 : 1;
    const wave = 0.5 + 0.25 * Math.sin(index / 4) + 0.25 * Math.sin(index / 45);
    const share = (salt: number) => Math.min(1, Math.max(0, 0.6 * wave + 0.4 * noise(index, salt)));
    const web = Math.round((150 + 120 * share(1)) * cut);
    const mobile = Math.round((80 + 80 * share(2)) * cut);
    return {
        period: date.toISOString().slice(0, 10),
        web_views: web,
        mobile_views: mobile,
        web_uniques: Math.round(web / 6.6),
        mobile_uniques: Math.round(mobile / 6.4),
    };
}

/** Scales the values so that they add up to exactly `total`. */
function fitted(values: number[], total: number): number[] {
    const sum = values.reduce((all, value) => all + value, 0);
    let before = 0;
    return values.map((value) => {
        const from = Math.round((before / sum) * total);
        before += value;
        return Math.round((before / sum) * total) - from;
    });
}

/** The last 30 days add up to the numbers of the design, and today has the numbers of C1. */
function history(): IAnalyticsSeriesPoint[] {
    const days: IAnalyticsSeriesPoint[] = [];
    const cursor = new Date(`${FIRST_DAY}T00:00:00Z`);
    const end = new Date(`${TODAY}T00:00:00Z`);
    while (cursor <= end) {
        days.push(rawDay(cursor, days.length));
        cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    const totals: Record<TCount, number> = { web_views: 6120, mobile_views: 3720, web_uniques: 930, mobile_uniques: 582 };
    const last: Record<TCount, number> = { web_views: 268, mobile_views: 144, web_uniques: 46, mobile_uniques: 25 };
    const earlier = days.slice(-30, -1);
    for (const count of COUNTS) {
        fitted(earlier.map((point) => point[count]), totals[count] - last[count]).forEach((value, index) => {
            earlier[index][count] = value;
        });
    }
    days[days.length - 1] = { period: TODAY, ...last };
    return days;
}

const HISTORY = history();

function byMonth(days: IAnalyticsSeriesPoint[]): IAnalyticsSeriesPoint[] {
    const months = new Map<string, IAnalyticsSeriesPoint>();
    for (const point of days) {
        const period = point.period.slice(0, 7);
        months.set(period, mapCounts(months.get(period) ?? noVisits(period), (value, count) => value + point[count]));
    }
    return [...months.values()];
}

/** Answers as `GET /admin/analytics/summary` does: one platform leaves the other at 0, websites stay whole. */
export function demoSummary(params: Required<IAnalyticsSummaryParams>, day: TDemoDay, longNames: boolean): IAnalyticsSummary {
    const { from, to, granularity, platform } = params;
    const factor = longNames ? LONG_FACTOR : 1;
    const whole =
        day === 'new' || day === 'loading' || day === 'failed'
            ? []
            : HISTORY.filter((point) => point.period >= from && point.period <= to && !(day === 'calm' && point.period === TODAY));
    const sum = (points: IAnalyticsSeriesPoint[]) =>
        points.reduce((all, point) => mapCounts(all, (value, count) => value + point[count]), noVisits(''));
    const all = sum(whole);
    const days = whole.map((point) =>
        mapCounts(point, (value, count) => (platform !== 'all' && !count.startsWith(platform) ? 0 : value * factor)),
    );
    const total = sum(days);
    const web = { views: total.web_views, unique_visitors: total.web_uniques };
    const mobile = { views: total.mobile_views, unique_visitors: total.mobile_uniques };
    const views = web.views + mobile.views;
    const visitors = web.unique_visitors + mobile.unique_visitors;
    const allViews = (all.web_views + all.mobile_views) * factor;
    const scaled = (value: number, now: number, base: number) => Math.round((value * now) / base);
    return {
        range: { from, to, granularity, platform },
        totals: { views, unique_visitors: visitors, web, mobile },
        series: granularity === 'month' ? byMonth(days) : days,
        top_pages:
            views === 0
                ? []
                : TOP_PAGES.map((page, index) => ({
                      ...page,
                      ...(longNames && index === 0 ? { keyword: LONG_PAGE, url: `/${LONG_PAGE}` } : {}),
                      views: scaled(page.views, views, 9840),
                      unique_visitors: scaled(page.unique_visitors, visitors, 1512),
                  })),
        referrers: allViews === 0 ? [] : REFERRERS.map((source) => ({ ...source, views: scaled(source.views, allViews, 9840) })),
    };
}
