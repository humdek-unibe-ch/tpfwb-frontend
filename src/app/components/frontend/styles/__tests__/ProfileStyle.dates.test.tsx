/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';

const authUser = vi.hoisted(() => ({
    createdAt: '2026-12-01T23:30:00Z' as string | null,
    lastLogin: '2026-12-19T08:31:02Z' as string | null,
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));
vi.mock('@refinedev/core', () => ({
    useLogout: () => ({ mutate: vi.fn(), mutateAsync: vi.fn() }),
}));
vi.mock('@mantine/notifications', () => ({
    notifications: { show: vi.fn() },
}));
vi.mock('../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({
        user: {
            id: '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b00',
            email: 'qa.user@tpfwb.test',
            name: 'QA User',
            user_name: 'qa.user',
            createdAt: authUser.createdAt,
            lastLogin: authUser.lastLogin,
            languageLocale: 'de-CH',
            timezoneLookupCode: 'Europe/Zurich',
            timezoneLookupValue: 'Zurich',
            timezoneId: 1,
            receivesNotifications: true,
            receivesEmails: true,
            activity: null,
        },
        isLoading: false,
    }),
}));

vi.mock('../../../../../hooks/useLookups', () => ({
    useLookupsByType: () => [],
}));

vi.mock('../../../../../hooks/mutations/useProfileMutations', () => ({
    useUpdateNameMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdatePasswordMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateTimezoneMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateCommunicationPreferencesMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateActivityPreferenceMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useDeleteAccountMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import ProfileStyle from '../ProfileStyle';

type TProfileStyle = ComponentProps<typeof ProfileStyle>['style'];

describe('ProfileStyle dates', () => {
    beforeEach(() => {
        authUser.createdAt = '2026-12-01T23:30:00Z';
        authUser.lastLogin = '2026-12-19T08:31:02Z';
    });

    it('the dates follow the person\'s language and zone', () => {
        renderWithProviders(<ProfileStyle style={{} as TProfileStyle} styleProps={{}} cssClass="" />);

        expect(screen.getByText('02.12.2026')).toBeInTheDocument();
        expect(screen.getByText('19.12.2026, 09:31')).toBeInTheDocument();
        expect(screen.queryByText('Never')).not.toBeInTheDocument();
    });

    it('a missing date is a dash', () => {
        authUser.lastLogin = null;
        renderWithProviders(<ProfileStyle style={{} as TProfileStyle} styleProps={{}} cssClass="" />);

        const lastLogin = screen.getByText('Last Login:');
        expect(lastLogin.parentElement).toHaveTextContent('—');
    });
});
