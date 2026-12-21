/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import type { IActivitySettings } from '../../../../../shared';

const settings: IActivitySettings = {
    activity_enabled: false,
    activity_track_page_time: true,
    activity_track_clicks: false,
    activity_audience: 'all_users',
    activity_personal_choice: 'opt_in',
    activity_pages_mode: 'all_except',
    activity_pages: [],
    activity_retention_days: 365,
    pages: [
        { id: 10, keyword: 'qa_act_one', title: 'Act One', tracked: false },
        { id: 11, keyword: 'qa_act_two', title: 'Act Two', tracked: false },
        { id: 12, keyword: 'other_page', title: 'Other', tracked: false },
    ],
};

const { permissionChecker, saveMutate } = vi.hoisted(() => ({
    permissionChecker: {
        hasPermission: vi.fn((p: string) => p === 'admin.activity.read' || p === 'admin.activity.update'),
    },
    saveMutate: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker }),
}));

vi.mock('../../../../../hooks/useActivitySettings', () => ({
    useActivitySettings: () => ({
        data: settings,
        isLoading: false,
        error: null,
    }),
    useSaveActivitySettings: () => ({
        mutateAsync: saveMutate,
        isPending: false,
    }),
}));

import { ActivitySetupPage } from '../ActivitySetupPage';

beforeEach(() => {
    permissionChecker.hasPermission.mockImplementation(
        (p: string) => p === PERMISSIONS.ADMIN_ACTIVITY_READ || p === PERMISSIONS.ADMIN_ACTIVITY_UPDATE,
    );
    saveMutate.mockClear().mockResolvedValue(undefined);
});

describe('ActivitySetupPage', () => {
    it('shows the warning first', () => {
        renderWithProviders(<ActivitySetupPage />);
        expect(screen.getByText('Set this up before your study starts')).toBeInTheDocument();
        expect(
            screen.getByText(/Nothing is recorded before tracking is on/i),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/cannot be recovered later/i),
        ).toBeInTheDocument();
    });

    it('saves all layers after Tick all shown for the search', async () => {
        const user = userEvent.setup();
        renderWithProviders(<ActivitySetupPage />);

        await user.type(screen.getByLabelText(/Search pages/i), 'qa_act');
        await user.click(screen.getByRole('button', { name: 'Tick all shown' }));
        await user.click(screen.getByRole('checkbox', { name: /Record participant activity/i }));
        await user.click(screen.getByRole('checkbox', { name: /Clicks on marked sections/i }));
        await user.click(screen.getByRole('radio', { name: /Only the ticked pages/i }));
        await user.click(screen.getByRole('radio', { name: /Always on for them/i }));

        const saveButtons = screen.getAllByRole('button', { name: /^Save$/i });
        await user.click(saveButtons[0]);

        expect(saveMutate).toHaveBeenCalled();
        const body = saveMutate.mock.calls[0][0] as Partial<IActivitySettings>;
        expect(body.activity_pages).toEqual([10, 11]);
        expect(body.activity_enabled).toBe(true);
        expect(body.activity_track_clicks).toBe(true);
        expect(body.activity_pages_mode).toBe('only_selected');
        expect(body.activity_personal_choice).toBe('none');
    });

    it('is read-only without update', () => {
        permissionChecker.hasPermission.mockImplementation(
            (p: string) => p === PERMISSIONS.ADMIN_ACTIVITY_READ,
        );
        renderWithProviders(<ActivitySetupPage />);

        expect(screen.queryByRole('button', { name: /^Save$/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Tick all shown' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Untick all shown' })).not.toBeInTheDocument();
        expect(screen.getByLabelText(/Search pages/i)).toBeEnabled();
        expect(screen.getByRole('checkbox', { name: /Record participant activity/i })).toBeDisabled();
    });

    it('a reader has the history and no Save', () => {
        permissionChecker.hasPermission.mockImplementation(
            (p: string) => p === PERMISSIONS.ADMIN_ACTIVITY_READ,
        );
        renderWithProviders(<ActivitySetupPage />);

        expect(screen.getByRole('button', { name: 'History of activity settings' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /^Save$/i })).not.toBeInTheDocument();
    });
});
