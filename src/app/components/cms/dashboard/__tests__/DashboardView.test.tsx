/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import type { IAnalyticsSummary, IDashboardToday } from '../../../../../types/responses/admin/analytics.types';
import { DashboardView, type IDashboardViewProps } from '../DashboardView';

const TODAY: IDashboardToday = {
    date: '2026-12-30',
    scheduled_jobs: {
        due_today: 124,
        executed_today: 98,
        by_status: { done: 96, queued: 22, failed: 4, skipped: 2 },
        test_due_today: 5,
    },
    data: {
        entries_today: 87,
        users_submitted_today: 64,
        test_entries_today: 3,
        total_tables: 12,
        total_rows: 4310,
    },
    people: { signed_in_today: 31, test_signed_in_today: 2 },
    visits: { views_today: 412, unique_visitors_today: 71, web_views_today: 268, mobile_views_today: 144 },
};

const SUMMARY: IAnalyticsSummary = {
    range: { from: '2026-12-01', to: '2026-12-30', granularity: 'day', platform: 'all' },
    totals: {
        views: 9840,
        unique_visitors: 1512,
        web: { views: 6120, unique_visitors: 930 },
        mobile: { views: 3720, unique_visitors: 582 },
    },
    series: [{ period: '2026-12-30', web_views: 200, mobile_views: 100, web_uniques: 40, mobile_uniques: 20 }],
    top_pages: [{ page_id: 1, keyword: 'diary', url: '/diary', views: 4210, unique_visitors: 610 }],
    referrers: [{ host: 'www.university.test', views: 120 }],
};

function props(over: Partial<IDashboardViewProps> = {}): IDashboardViewProps {
    return {
        userName: 'Mara Keller',
        today: '2026-12-30',
        rights: { jobs: true, numbers: true, pages: true },
        attention: { data: 3 },
        operations: { data: TODAY },
        summary: { data: SUMMARY },
        address: { platform: 'all', days: '30', chart: 'views' },
        onAddress: vi.fn(),
        ...over,
    };
}

describe('DashboardView', () => {
    it('showsWhatAPersonMaySee', () => {
        const { rerender } = renderWithProviders(<DashboardView {...props()} />);
        const cards = () => screen.queryAllByRole('region').map((card) => within(card).getByRole('heading', { level: 2 }).textContent);
        const links = () =>
            Array.from(document.querySelectorAll('[data-dashboard="today"] a')).map((link) => link.textContent);
        expect(cards()).toEqual(['Needs attention', 'Messages and tasks', 'People', 'Visits']);
        expect(links()).toEqual(['Open Needs attention', 'Scheduled Jobs']);
        expect(screen.queryByText('Your role does not include the usage numbers.')).not.toBeInTheDocument();

        rerender(
            <DashboardView
                {...props({
                    rights: { jobs: true, numbers: false, pages: false },
                    operations: { data: { ...TODAY, data: null, people: null, visits: null } },
                    summary: {},
                })}
            />,
        );
        expect(cards()).toEqual(['Needs attention', 'Messages and tasks']);
        expect(links()).toEqual(['Open Needs attention', 'Scheduled Jobs']);
        expect(screen.getByText('Your role does not include the usage numbers.')).toBeInTheDocument();

        rerender(
            <DashboardView {...props({ rights: { jobs: false, numbers: true, pages: true } })} />,
        );
        expect(cards()).toEqual(['Messages and tasks', 'People', 'Visits']);
        expect(links()).toEqual([]);
        expect(screen.queryByRole('link', { name: 'Scheduled Jobs' })).not.toBeInTheDocument();
        expect(screen.queryByRole('region', { name: 'Needs attention' })).not.toBeInTheDocument();

        rerender(
            <DashboardView
                {...props({
                    rights: { jobs: false, numbers: false, pages: false },
                    attention: {},
                    operations: {},
                    summary: {},
                })}
            />,
        );
        expect(screen.queryAllByRole('region')).toHaveLength(0);
        expect(screen.getByText('Your role does not include the usage numbers.')).toBeInTheDocument();
    });

    it('aFailedCardLeavesTheOthers', () => {
        renderWithProviders(
            <DashboardView {...props({ operations: { error: 'the server did not answer' } })} />,
        );
        const failed = 'This could not be loaded: the server did not answer. Reload the page to try again.';
        expect(screen.getByRole('region', { name: 'Messages and tasks' })).toHaveTextContent(failed);
        expect(screen.getByRole('region', { name: 'People' })).toHaveTextContent(failed);
        expect(screen.getByText('3 things')).toBeInTheDocument();
    });

    it('aPageIsALinkOnlyWithTheRight', () => {
        const { rerender } = renderWithProviders(<DashboardView {...props()} />);
        expect(screen.getByRole('link', { name: 'diary' })).toHaveAttribute('href', '/admin/pages/diary');

        rerender(<DashboardView {...props({ rights: { jobs: true, numbers: true, pages: false } })} />);
        expect(screen.queryByRole('link', { name: 'diary' })).not.toBeInTheDocument();
        expect(screen.getAllByText('diary').length).toBeGreaterThan(0);
    });

    it('noNumberBeforeItsData', () => {
        renderWithProviders(
            <DashboardView
                {...props({
                    attention: {},
                    operations: {},
                    summary: {},
                })}
            />,
        );
        const today = document.querySelector('[data-dashboard="today"]');
        expect(today).toBeTruthy();
        expect(today?.textContent ?? '').not.toMatch(/\d/);
        expect(screen.getByRole('region', { name: 'Needs attention' })).toBeInTheDocument();
        expect(screen.getByRole('region', { name: 'Messages and tasks' })).toBeInTheDocument();
        expect(screen.getByRole('region', { name: 'People' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Visits' })).toBeInTheDocument();
        expect(document.querySelector('[data-dashboard="visits"]')?.firstElementChild?.textContent).toBe('');
    });

    it('reports a choice and keeps the present numbers while it loads', async () => {
        const onAddress = vi.fn();
        const { rerender } = renderWithProviders(<DashboardView {...props({ onAddress })} />);
        await userEvent.click(screen.getByRole('radio', { name: '90 days' }));
        expect(onAddress).toHaveBeenCalledWith({ days: '90' });
        await userEvent.click(screen.getByRole('radio', { name: 'Mobile' }));
        expect(onAddress).toHaveBeenCalledWith({ platform: 'mobile' });
        await userEvent.click(screen.getByRole('radio', { name: 'Visitors' }));
        expect(onAddress).toHaveBeenCalledWith({ chart: 'visitors' });

        rerender(<DashboardView {...props({ address: { platform: 'all', days: '90', chart: 'views' } })} />);
        const visits = within(document.querySelector<HTMLElement>('[data-dashboard="visits"]')!);
        expect(screen.getByText('2 Oct to 30 Dec')).toBeInTheDocument();
        expect(visits.getByText('9,840')).toBeInTheDocument();
        expect(visits.getByRole('heading', { name: 'Top pages' })).toBeInTheDocument();
        expect(visits.getByRole('heading', { name: 'Traffic sources' })).toBeInTheDocument();
    });

    it('says in Visits why it could not be loaded', () => {
        renderWithProviders(<DashboardView {...props({ summary: { error: 'the server did not answer' } })} />);
        expect(screen.getByRole('region', { name: 'Visits' })).toHaveTextContent(
            'This could not be loaded: the server did not answer. Reload the page to try again.',
        );
        expect(screen.getByRole('region', { name: 'People' })).toHaveTextContent('64 people');
    });
});
