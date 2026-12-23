/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ScheduledJobsRunnerPanel } from '../ScheduledJobsRunnerPanel';

vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({
        permissionChecker: {
            hasPermission: (name: string) =>
                name === 'admin.scheduled_job.read' ||
                name === 'admin.scheduled_job.manage' ||
                name === 'admin.scheduled_job.execute',
        },
    }),
}));

vi.mock('../../../../../../hooks/useScheduledJobs', () => ({
    useScheduledJobRunnerStatus: () => ({
        data: {
            settings: {
                enabled: true,
                lock_ttl_seconds: 300,
                stale_running_after_seconds: 600,
                retention_max_runs: 100,
                tick_seconds: 60,
                concurrency: 2,
                limit_per_run: 50,
            },
            last_run: null,
            queue: { due_queued_count: 0, running_count: 0, stale_running_count: 0 },
            health: { next_eligible_run_at: null, scheduler_appears_stale: false, last_error_message: null },
        },
        isLoading: false,
        isFetching: false,
        refetch: vi.fn(),
    }),
    useToggleRunnerMutation: () => ({ mutate: vi.fn(), isPending: false }),
    useRunDueJobsNowMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));

describe('ScheduledJobsRunnerPanel', () => {
    it('shows env timings read-only', () => {
        renderWithProviders(<ScheduledJobsRunnerPanel />);
        expect(
            screen.getByText('Tick every 60 s, 2 at a time, up to 50 jobs per tick. Set by the server (instance environment).'),
        ).toBeInTheDocument();
        expect(screen.queryByLabelText('Interval (seconds)')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Max jobs per run')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Save settings' })).not.toBeInTheDocument();
        expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    });
});
