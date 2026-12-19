/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import type { IAdminActivityEventsData } from '../../../../../shared';

const events: IAdminActivityEventsData = {
    events: [
        {
            id: 1,
            user: { id: 38, public_id: '11111111-1111-4111-8111-111111111111', label: 'Pat' },
            kind: 'page_view',
            client_type: 'mobile',
            client_version: '0.1.0',
            page: { id: 102, keyword: 'qa_act' },
            page_ref: 'page:102@v1',
            section_id: null,
            started_at: '2026-01-02T10:00:00Z',
            ended_at: '2026-01-02T10:00:16Z',
            visible_ms: 15869,
            job_id: null,
        },
    ],
    pagination: { page: 1, pageSize: 50, totalCount: 8, totalPages: 1, hasNext: false, hasPrevious: false },
};

vi.mock('../../../../../hooks/useActivitySettings', () => ({
    useActivityEvents: () => ({
        data: events,
        isLoading: false,
        error: null,
    }),
}));

vi.mock('../../../../../api/admin/activity.api', () => ({
    AdminActivityApi: {
        exportUrl: () => '/api/admin/activity/export',
    },
}));

import { ActivityEventsPage } from '../ActivityEventsPage';

describe('ActivityEventsPage', () => {
    it("shows the server's count and words", () => {
        renderWithProviders(<ActivityEventsPage />);

        expect(screen.getByText('8 events')).toBeInTheDocument();
        const table = screen.getByRole('table');
        expect(within(table).getByText('Page view')).toBeInTheDocument();
        expect(within(table).getByText('Mobile')).toBeInTheDocument();
        expect(within(table).getByText('15.9 s')).toBeInTheDocument();
        expect(within(table).getByText('#38 Pat')).toBeInTheDocument();
        expect(within(table).getByText('#102 qa_act')).toBeInTheDocument();
        expect(screen.queryByText('page_view')).not.toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: 'Export CSV' })).toHaveLength(1);
        expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    });
});
