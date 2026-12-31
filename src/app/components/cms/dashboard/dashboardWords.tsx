/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { ActionIcon, Skeleton, Tooltip } from '@mantine/core';
import { IconHelpCircle } from '@tabler/icons-react';
import type { TDashboardAddress } from '../../../../config/admin-first-read';
import type {
    IDashboardToday,
    TAnalyticsGranularity,
    TAnalyticsPlatform,
} from '../../../../types/responses/admin/analytics.types';
import { getJobStatusColor, getJobStatusLabel } from '../scheduled-jobs/utils/job-status';
import type { IStatusBarPart } from '../shared/status-bar';
import classes from './DashboardView.module.css';

type TData = NonNullable<IDashboardToday['data']>;
type TPeople = NonNullable<IDashboardToday['people']>;

/** A tooltip opens when one points at it, reaches it with Tab or touches it. */
const OPENS = { hover: true, focus: true, touch: true };

export const WORDS = {
    dayHint: 'The day begins at 00:00 UTC',
    attentionLink: 'Open Needs attention',
    ranHint: 'Also counts what was due earlier.',
    jobsLink: 'Scheduled Jobs',
    signedInHint: 'Each person counts once. People who stayed signed in, for example in the app, are not counted.',
    visitorsHint: 'Each day counts anew: who comes on three days counts three times.',
    noVisits: 'No visits in these days.',
    noPages: 'No page views in these days.',
    noSources: 'No visits from other websites in these days.',
    anonymous: 'Counting is anonymous. No addresses and no personal data are kept.',
    noNumbers: 'Your role does not include the usage numbers.',
    noAnswer: 'the server did not answer',
} as const;

export const PLATFORM_WORDS: Record<TAnalyticsPlatform, string> = { all: 'All', web: 'Web', mobile: 'Mobile' };

export const DAYS_WORDS: Record<TDashboardAddress['days'], string> = {
    '7': '7 days',
    '30': '30 days',
    '90': '90 days',
    '12m': '12 months',
    all: 'All time',
};

export const MEASURE_WORDS: Record<TDashboardAddress['chart'], string> = { views: 'Views', visitors: 'Visitors' };

export const numberText = (value: number): string => value.toLocaleString('en-GB');

/** "1" always takes the singular. */
export const wordFor = (count: number, one: string, many: string): string => (count === 1 ? one : many);

const counted = (count: number, one: string, many: string): string => `${numberText(count)} ${wordFor(count, one, many)}`;

const Bold = ({ children }: { children: ReactNode }) => <strong className={classes.bold}>{children}</strong>;

/** The last words of a sentence, a question mark that explains them, and the full stop: they stay on one line. */
function WithHint({ last, hint }: { last: string; hint: string }) {
    return (
        <span className={classes.together}>
            {last}
            <span className={classes.hintPlace}>
                <Tooltip label={hint} multiline maw={280} events={OPENS}>
                    <ActionIcon className={classes.hint} variant="subtle" color="gray" aria-label={hint}>
                        <IconHelpCircle size={14} />
                    </ActionIcon>
                </Tooltip>
            </span>
            .
        </span>
    );
}

function utcDate(day: string): Date {
    const [year, month, date] = day.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, date || 1));
}

const WEEKDAY = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long' });
const DAY_MONTH = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long' });
const SHORT_DAY = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' });
const SHORT_DAY_YEAR = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const MONTH_YEAR = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short', year: 'numeric' });

/** `Wednesday, 30 December`. One formatter for all of it would leave out the comma. */
export function dayText(today: string): string {
    const date = utcDate(today);
    return `${WEEKDAY.format(date)}, ${DAY_MONTH.format(date)}`;
}

/** `5 Dec`, or `Dec 2026` for a month. */
export function periodText(period: string, granularity: TAnalyticsGranularity): string {
    return (granularity === 'month' ? MONTH_YEAR : SHORT_DAY).format(utcDate(period));
}

/** `1 Dec to 30 Dec`, with the year when it is not this year. */
export function rangeText(from: string, to: string, today: string): string {
    const one = (day: string) =>
        (day.slice(0, 4) === today.slice(0, 4) ? SHORT_DAY : SHORT_DAY_YEAR).format(utcDate(day));
    return `${one(from)} to ${one(to)}`;
}

/** What the chart shows, for a screen reader: `Page views, Web and Mobile, last 30 days`. */
export function chartLabel(
    platform: TAnalyticsPlatform,
    days: TDashboardAddress['days'],
    measure: TDashboardAddress['chart'],
): string {
    const what = measure === 'views' ? 'Page views' : 'Visitors';
    const where = platform === 'all' ? 'Web and Mobile' : PLATFORM_WORDS[platform];
    const when = days === 'all' ? 'all time' : `last ${DAYS_WORDS[days]}`;
    return `${what}, ${where}, ${when}`;
}

export function greetingText(userName: string | null, today: string): ReactNode {
    return (
        <span className={classes.greeting}>
            {userName ? `Welcome back, ${userName}` : 'Welcome back'} ·{' '}
            <Tooltip label={WORDS.dayHint} events={OPENS}>
                <span className={classes.day} tabIndex={0}>
                    {dayText(today)}
                </span>
            </Tooltip>
        </span>
    );
}

export function attentionSentence(count: number): ReactNode {
    if (count <= 0) return 'Nothing needs your attention.';
    return (
        <>
            <Bold>{counted(count, 'thing', 'things')}</Bold> {wordFor(count, 'needs', 'need')} your attention.
        </>
    );
}

export function jobsSentence(jobs: IDashboardToday['scheduled_jobs']): ReactNode {
    const { due_today: due, executed_today: ran } = jobs;
    if (due <= 0 && ran <= 0) return 'No messages or tasks are due today.';
    return (
        <>
            {due <= 0 ? (
                'No messages or tasks are due today'
            ) : (
                <>
                    <Bold>{numberText(due)}</Bold> {wordFor(due, 'is', 'are')} due today
                </>
            )}
            , <Bold>{numberText(ran)}</Bold> ran <WithHint last="today" hint={WORDS.ranHint} />
        </>
    );
}

export function testJobsLine(count: number): ReactNode {
    return count > 0 ? `${numberText(count)} more for test participants.` : null;
}

const persons = (count: number): string => counted(count, 'person', 'people');
const entries = (count: number): string => counted(count, 'entry', 'entries');

function sentPart(people: number, sent: number): ReactNode {
    if (sent <= 0) return 'Nobody has sent an entry today.';
    // Entries without a person count as real ones (C1).
    if (people <= 0) {
        return (
            <>
                <Bold>{entries(sent)}</Bold> {wordFor(sent, 'was', 'were')} sent today.
            </>
        );
    }
    return (
        <>
            <Bold>{persons(people)}</Bold> sent {entries(sent)} today.
        </>
    );
}

export function peopleSentence(data: TData, people: TPeople): ReactNode {
    const sent = data.entries_today;
    const signedIn = people.signed_in_today;
    if (sent <= 0 && signedIn <= 0) return 'Nobody has sent an entry or signed in today.';
    return (
        <>
            {sentPart(data.users_submitted_today, sent)}{' '}
            {signedIn <= 0 ? (
                'Nobody has signed in today.'
            ) : (
                <>
                    <Bold>{persons(signedIn)}</Bold> <WithHint last="signed in" hint={WORDS.signedInHint} />
                </>
            )}
        </>
    );
}

export function visitsSentence(visits: NonNullable<IDashboardToday['visits']>): ReactNode {
    if (visits.views_today <= 0) return 'No visits yet today.';
    const visitors = counted(visits.unique_visitors_today, 'visitor', 'visitors');
    const views = counted(visits.views_today, 'page view', 'page views');
    return `${visitors}, ${views}: ${numberText(visits.web_views_today)} on the web, ${numberText(visits.mobile_views_today)} in the app.`;
}

export function testPeopleLine(data: TData, people: TPeople): ReactNode {
    const parts: string[] = [];
    if (data.test_entries_today > 0) parts.push(entries(data.test_entries_today));
    if (people.test_signed_in_today > 0) parts.push(`${numberText(people.test_signed_in_today)} signed in`);
    return parts.length > 0 ? `Test participants: ${parts.join(', ')}.` : null;
}

export function tablesLine(data: TData): ReactNode {
    if (data.total_tables <= 0) return 'No data tables yet';
    return `${counted(data.total_tables, 'data table', 'data tables')} with ${entries(data.total_rows)} in total`;
}

/** A reason of the server may end with a full stop of its own. */
export function failedText(reason: string): string {
    return `This could not be loaded: ${reason.trim().replace(/\.+$/, '')}. Reload the page to try again.`;
}

/** Grey bars in the shape of lines of text, each as high as its line. */
export function LoadingLines({ widths, isQuiet = false }: { widths: string[]; isQuiet?: boolean }) {
    return (
        <div className={isQuiet ? classes.quiet : classes.line} aria-hidden="true">
            {widths.map((width, index) => (
                <div key={index} className={classes.loadingLine}>
                    <Skeleton height={isQuiet ? 10 : 12} width={width} />
                </div>
            ))}
        </div>
    );
}

const STATUS_ORDER = ['done', 'queued', 'running', 'failed', 'skipped', 'cancelled', 'delivery_unknown', 'deleted'];
const BAD_STATUSES = ['failed', 'delivery_unknown'];

/** The same reading of a code as `getJobStatusLabel`. */
const statusKey = (code: string): string => code.trim().toLowerCase().replace(/\s+/g, '_');

function statusRank(code: string): number {
    const rank = STATUS_ORDER.indexOf(statusKey(code));
    return rank < 0 ? STATUS_ORDER.length : rank;
}

/** The parts of the status bar: known statuses in a fixed order, then unknown ones as the server sent them. */
export function statusParts(byStatus: Record<string, number>): IStatusBarPart[] {
    return Object.entries(byStatus)
        .filter(([, count]) => count > 0)
        .sort(([a], [b]) => statusRank(a) - statusRank(b))
        .map(([code, count]) => ({
            key: code,
            label: getJobStatusLabel(code).toLowerCase(),
            count,
            color: getJobStatusColor(code),
            isBad: BAD_STATUSES.includes(statusKey(code)),
        }));
}
