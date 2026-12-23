/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';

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
            createdAt: '2026-12-01T23:30:00Z',
            lastLogin: '2026-12-19T08:31:02Z',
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

describe('ProfileStyle columns', () => {
    it('uses a responsive grid for two columns', () => {
        const { container } = renderWithProviders(
            <ProfileStyle
                style={{ profile_columns: { content: '2' } } as TProfileStyle}
                styleProps={{}}
                cssClass=""
            />,
        );

        const grid = container.querySelector('.mantine-SimpleGrid-root');
        expect(grid).not.toBeNull();
        const wrappingGroups = Array.from(grid?.children ?? []).filter((child) =>
            child.classList.contains('mantine-Group-root'),
        );
        expect(wrappingGroups).toHaveLength(0);
    });
});
