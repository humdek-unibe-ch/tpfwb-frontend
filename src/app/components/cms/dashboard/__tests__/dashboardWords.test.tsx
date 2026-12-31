/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import type { IAnalyticsSummary, IDashboardToday } from '../../../../../types/responses/admin/analytics.types';
import { describeApiError } from '../../../../../utils/api-error-texts';
import { DashboardView, type IDashboardViewProps } from '../DashboardView';
import {
    attentionSentence,
    chartLabel,
    dayText,
    failedText,
    greetingText,
    jobsSentence,
    peopleSentence,
    periodText,
    rangeText,
    statusParts,
    tablesLine,
    testJobsLine,
    testPeopleLine,
    visitsSentence,
    WORDS,
} from '../dashboardWords';

type TJobs = IDashboardToday['scheduled_jobs'];
type TData = NonNullable<IDashboardToday['data']>;
type TPeople = NonNullable<IDashboardToday['people']>;
type TVisits = NonNullable<IDashboardToday['visits']>;

const jobs = (due_today: number, executed_today: number): TJobs => ({
    due_today,
    executed_today,
    by_status: {},
    test_due_today: 0,
});
const data = (over: Partial<TData> = {}): TData => ({
    entries_today: 87,
    users_submitted_today: 64,
    test_entries_today: 3,
    total_tables: 12,
    total_rows: 4310,
    ...over,
});
const people = (signed_in_today: number, test_signed_in_today = 2): TPeople => ({ signed_in_today, test_signed_in_today });
const sent = (users_submitted_today: number, entries_today: number) => data({ users_submitted_today, entries_today });
const visits = (unique_visitors_today: number, web: number, mobile: number): TVisits => ({
    views_today: web + mobile,
    unique_visitors_today,
    web_views_today: web,
    mobile_views_today: mobile,
});

const TODAY: IDashboardToday = {
    date: '2026-12-30',
    scheduled_jobs: { ...jobs(124, 98), by_status: { done: 96, queued: 22, failed: 4, skipped: 2 } },
    data: data(),
    people: people(31),
    visits: visits(71, 268, 144),
};
const NONE = { views: 0, unique_visitors: 0 };
const EMPTY: IAnalyticsSummary = {
    range: { from: '2026-12-01', to: '2026-12-30', granularity: 'day', platform: 'all' },
    totals: { ...NONE, web: NONE, mobile: NONE },
    series: [],
    top_pages: [],
    referrers: [],
};

function draw(node: ReactNode): HTMLElement {
    renderWithProviders(<div data-testid="words">{node}</div>);
    return screen.getByTestId('words');
}

function drawView(over: Partial<IDashboardViewProps> = {}) {
    renderWithProviders(
        <DashboardView
            userName="Mara Keller"
            today="2026-12-30"
            rights={{ jobs: true, numbers: true, pages: true }}
            attention={{ data: 0 }}
            operations={{ data: TODAY }}
            summary={{ data: EMPTY }}
            address={{ platform: 'all', days: '30', chart: 'views' }}
            onAddress={vi.fn()}
            {...over}
        />,
    );
}

/** The text with its bold parts in `**`, as the table of texts writes them. */
function marked(node: Node): string {
    if (node instanceof HTMLElement && node.tagName === 'STRONG') return `**${node.textContent}**`;
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
    return Array.from(node.childNodes).map(marked).join('');
}

async function expectHint(target: HTMLElement, hint: string) {
    await userEvent.hover(target);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(hint);
}

describe('dashboard words', () => {
    it.each<[string, () => ReactNode, string]>([
        ['T1 many', () => greetingText('Mara Keller', '2026-12-30'), 'Welcome back, Mara Keller · Wednesday, 30 December'],
        ['T1 none', () => greetingText(null, '2026-12-30'), 'Welcome back · Wednesday, 30 December'],
        ['T2 many', () => attentionSentence(3), '**3 things** need your attention.'],
        ['T2 one', () => attentionSentence(1), '**1 thing** needs your attention.'],
        ['T2 none', () => attentionSentence(0), 'Nothing needs your attention.'],
        ['T4 many', () => jobsSentence(jobs(124, 98)), '**124** are due today, **98** ran today.'],
        ['T4 one', () => jobsSentence(jobs(1, 1)), '**1** is due today, **1** ran today.'],
        ['T4 none', () => jobsSentence(jobs(0, 0)), 'No messages or tasks are due today.'],
        ['T4 none due, some ran', () => jobsSentence(jobs(0, 2)), 'No messages or tasks are due today, **2** ran today.'],
        ['T7 many', () => testJobsLine(5), '5 more for test participants.'],
        ['T7 one', () => testJobsLine(1), '1 more for test participants.'],
        ['T9 many', () => peopleSentence(sent(64, 87), people(31)), '**64 people** sent 87 entries today. **31 people** signed in.'],
        ['T9 one', () => peopleSentence(sent(1, 1), people(1)), '**1 person** sent 1 entry today. **1 person** signed in.'],
        ['T9 no entry', () => peopleSentence(sent(0, 0), people(31)), 'Nobody has sent an entry today. **31 people** signed in.'],
        ['T9 nobody signed in', () => peopleSentence(sent(64, 87), people(0)), '**64 people** sent 87 entries today. Nobody has signed in today.'],
        ['T9 neither', () => peopleSentence(sent(0, 0), people(0)), 'Nobody has sent an entry or signed in today.'],
        ['T9 entries without a person', () => peopleSentence(sent(0, 3), people(0)), '**3 entries** were sent today. Nobody has signed in today.'],
        ['T11 many', () => visitsSentence(visits(71, 268, 144)), '71 visitors, 412 page views: 268 on the web, 144 in the app.'],
        ['T11 one', () => visitsSentence(visits(1, 1, 0)), '1 visitor, 1 page view: 1 on the web, 0 in the app.'],
        ['T11 none', () => visitsSentence(visits(0, 0, 0)), 'No visits yet today.'],
        ['T12 many', () => testPeopleLine(data(), people(31, 2)), 'Test participants: 3 entries, 2 signed in.'],
        ['T12 one', () => testPeopleLine(data({ test_entries_today: 1 }), people(31, 1)), 'Test participants: 1 entry, 1 signed in.'],
        ['T12 no entry', () => testPeopleLine(data({ test_entries_today: 0 }), people(31, 2)), 'Test participants: 2 signed in.'],
        ['T12 nobody signed in', () => testPeopleLine(data(), people(31, 0)), 'Test participants: 3 entries.'],
        ['T13 many', () => tablesLine(data()), '12 data tables with 4,310 entries in total'],
        ['T13 one', () => tablesLine(data({ total_tables: 1, total_rows: 1 })), '1 data table with 1 entry in total'],
        ['T13 none', () => tablesLine(data({ total_tables: 0, total_rows: 0 })), 'No data tables yet'],
        [
            'T19',
            () => failedText(describeApiError(new Error('down'), WORDS.noAnswer)),
            'This could not be loaded: the server did not answer. Reload the page to try again.',
        ],
        ['thousands', () => attentionSentence(1200), '**1,200 things** need your attention.'],
    ])('%s', (_name, node, text) => {
        expect(marked(draw(node()))).toBe(text);
    });

    it('T7 and T12 none: no line', () => {
        expect(testJobsLine(0)).toBeNull();
        expect(testPeopleLine(data({ test_entries_today: 0 }), people(31, 0))).toBeNull();
    });

    it('T1 tooltip of the date', async () => {
        draw(greetingText('Mara Keller', '2026-12-30'));
        const day = screen.getByText('Wednesday, 30 December');
        expect(day).toHaveAttribute('tabindex', '0');
        await expectHint(day, 'The day begins at 00:00 UTC');
    });

    it('T5 tooltip of ran today', async () => {
        draw(jobsSentence(jobs(0, 2)));
        await expectHint(screen.getByRole('button', { name: 'Also counts what was due earlier.' }), 'Also counts what was due earlier.');
    });

    it('T10 tooltip of signed in', async () => {
        const hint = 'Each person counts once. People who stayed signed in, for example in the app, are not counted.';
        draw(peopleSentence(data(), people(31)));
        await expectHint(screen.getByRole('button', { name: hint }), hint);
    });

    it('T14 tooltip of the visitors in Visits', async () => {
        const hint = 'Each day counts anew: who comes on three days counts three times.';
        drawView();
        await expectHint(within(screen.getByRole('region', { name: 'Visits' })).getByRole('button', { name: hint }), hint);
    });

    it('T3, T8, T15, T16 and T17 stand on the screen, also when nothing is there', () => {
        drawView({ operations: { data: { ...TODAY, scheduled_jobs: jobs(0, 0) } } });
        expect(screen.getByRole('link', { name: 'Open Needs attention' })).toHaveAttribute('href', '/admin/attention');
        expect(screen.getByRole('link', { name: 'Scheduled Jobs' })).toHaveAttribute('href', '/admin/scheduled-jobs');
        expect(screen.getByRole('img', { name: 'Due today: none' })).toBeInTheDocument();
        expect(screen.getByText('No visits in these days.')).toBeInTheDocument();
        expect(screen.getByText('No page views in these days.')).toBeInTheDocument();
        expect(screen.getByText('No visits from other websites in these days.')).toBeInTheDocument();
        expect(screen.getByText('Counting is anonymous. No addresses and no personal data are kept.')).toBeInTheDocument();
    });

    it('T18 without the numbers', () => {
        drawView({ rights: { jobs: true, numbers: false, pages: false } });
        expect(screen.getByText('Your role does not include the usage numbers.')).toBeInTheDocument();
    });

    it('T6 writes the number first and the word in lower case', () => {
        drawView();
        expect(screen.getByText('96 done')).toBeInTheDocument();
    });

    it('orders all eight statuses, leaves out those without a job and marks the bad ones', () => {
        const parts = statusParts({
            deleted: 1,
            delivery_unknown: 2,
            cancelled: 3,
            skipped: 4,
            failed: 5,
            running: 6,
            queued: 7,
            done: 8,
            never: 0,
        });
        expect(parts.map((part) => `${part.count} ${part.label}`)).toEqual([
            '8 done',
            '7 queued',
            '6 running',
            '5 failed',
            '4 skipped',
            '3 cancelled',
            '2 delivery unknown',
            '1 deleted',
        ]);
        expect(parts.filter((part) => part.isBad).map((part) => part.key)).toEqual(['failed', 'delivery_unknown']);
        expect(parts[0].color).toBe('green');
        expect(statusParts({})).toEqual([]);
    });

    it('knows a status in capitals and shows an unknown one last, as the server sent it', () => {
        const parts = statusParts({ paused_by_plugin: 4, DELIVERY_UNKNOWN: 1, done: 2 });
        expect(parts.map((part) => part.label)).toEqual(['done', 'delivery unknown', 'paused_by_plugin']);
        expect(parts[1]).toMatchObject({ key: 'DELIVERY_UNKNOWN', isBad: true });
        expect(parts[2]).toMatchObject({ color: 'gray', isBad: false });
    });

    it('writes days, months and ranges from the UTC day', () => {
        expect(dayText('2026-12-30')).toBe('Wednesday, 30 December');
        expect(periodText('2026-12-05', 'day')).toBe('5 Dec');
        expect(periodText('2026-12', 'month')).toBe('Dec 2026');
        expect(rangeText('2026-12-01', '2026-12-30', '2026-12-30')).toBe('1 Dec to 30 Dec');
        expect(rangeText('2000-01-01', '2026-12-30', '2026-12-30')).toBe('1 Jan 2000 to 30 Dec');
        expect(chartLabel('all', '30', 'views')).toBe('Page views, Web and Mobile, last 30 days');
        expect(chartLabel('mobile', 'all', 'visitors')).toBe('Visitors, Mobile, all time');
    });
});
