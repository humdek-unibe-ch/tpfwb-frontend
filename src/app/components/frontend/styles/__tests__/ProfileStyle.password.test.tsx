/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';

const { signOutMock, pushMock, updatePasswordMock } = vi.hoisted(() => ({
    signOutMock: vi.fn(),
    pushMock: vi.fn(),
    updatePasswordMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: pushMock, replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));
vi.mock('@refinedev/core', () => ({
    useLogout: () => ({ mutate: signOutMock, mutateAsync: signOutMock }),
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
    useUpdatePasswordMutation: () => ({ mutate: updatePasswordMock, mutateAsync: updatePasswordMock, isPending: false }),
    useUpdateTimezoneMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateCommunicationPreferencesMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateActivityPreferenceMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useDeleteAccountMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import ProfileStyle from '../ProfileStyle';

type TProfileStyle = ComponentProps<typeof ProfileStyle>['style'];

describe('ProfileStyle password change', () => {
    beforeEach(() => {
        signOutMock.mockReset().mockResolvedValue(undefined);
        pushMock.mockReset();
        updatePasswordMock.mockReset().mockImplementation((_vars, options?: { onSuccess?: () => void }) => {
            options?.onSuccess?.();
        });
    });

    it('signs out and opens the sign-in page after a successful change', async () => {
        const { container } = renderWithProviders(
            <ProfileStyle style={{} as TProfileStyle} styleProps={{}} cssClass="" />,
        );
        const current = container.querySelector('input[autocomplete="current-password"]')
            ?? container.querySelectorAll('input[type="password"]')[0];
        const passwords = container.querySelectorAll('input[type="password"]');
        fireEvent.change(passwords[0] as HTMLInputElement, { target: { value: 'old-secret' } });
        fireEvent.change(passwords[1] as HTMLInputElement, { target: { value: 'new-secret-1' } });
        fireEvent.change(passwords[2] as HTMLInputElement, { target: { value: 'new-secret-1' } });
        fireEvent.submit((passwords[0] as HTMLInputElement).closest('form') as HTMLFormElement);

        await waitFor(() => expect(signOutMock).toHaveBeenCalledTimes(1));
        expect(pushMock).toHaveBeenCalledWith('/login');
        expect(current).not.toBeNull();
    });
});
