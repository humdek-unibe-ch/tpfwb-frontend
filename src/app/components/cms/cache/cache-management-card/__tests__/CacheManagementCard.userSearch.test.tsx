/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { PERMISSIONS } from '../../../../../../types/auth/jwt-payload.types';

Element.prototype.scrollIntoView = vi.fn();

const state = vi.hoisted(() => ({
    held: new Set<string>(),
    useUsers: vi.fn(),
    clearUser: vi.fn(),
}));

vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker: { hasPermission: (name: string) => state.held.has(name) } }),
}));
vi.mock('../../../../../../hooks/useCache', () => {
    const mutation = () => ({ mutate: vi.fn(), isPending: false });
    return {
        useClearAllCachesMutation: mutation,
        useClearCacheCategoryMutation: mutation,
        useClearUserCacheMutation: () => ({ mutate: state.clearUser, isPending: false }),
        useResetCacheStatsMutation: mutation,
    };
});
vi.mock('../../../../../../hooks/useSectionUtility', () => ({
    useClearApiRoutesCacheMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('../../../../../../hooks/useUsers', () => ({
    useUsers: (...args: unknown[]) => state.useUsers(...args),
}));

import { CacheManagementCard } from '../CacheManagementCard';

describe('CacheManagementCard user search', () => {
    beforeEach(() => {
        state.held = new Set([PERMISSIONS.ADMIN_CACHE_READ, PERMISSIONS.ADMIN_CACHE_CLEAR]);
        state.useUsers.mockReset();
        state.clearUser.mockReset();
        state.useUsers.mockImplementation((params: { search?: string }) => ({
            data: {
                users: params.search === 'late' ? [{ id: 101, email: 'late@tpfwb.test' }] : [],
            },
        }));
    });

    it('asks the server for the typed name', async () => {
        renderWithProviders(<CacheManagementCard />);
        await userEvent.type(screen.getByRole('combobox', { name: 'User' }), 'late');
        expect(state.useUsers).toHaveBeenCalledWith(
            expect.objectContaining({ search: 'late', pageSize: 25 }),
            expect.anything(),
        );
    });

    it('keeps the picked person while the search changes', async () => {
        renderWithProviders(<CacheManagementCard />);
        const picker = screen.getByRole('combobox', { name: 'User' });
        await userEvent.type(picker, 'late');
        await userEvent.click(await screen.findByRole('option', { name: 'late@tpfwb.test (ID: 101)', hidden: true }));
        await userEvent.clear(picker);
        await userEvent.type(picker, 'x');
        await userEvent.click(screen.getByRole('button', { name: 'Clear User' }));
        expect(state.clearUser).toHaveBeenCalledWith({ user_id: 101 });
    });

    it('offers a person the server found by name', async () => {
        state.useUsers.mockImplementation((params: { search?: string }) => ({
            data: {
                users: params.search === 'Late Comer' ? [{ id: 102, email: 'x7@tpfwb.test', name: 'Late Comer' }] : [],
            },
        }));
        renderWithProviders(<CacheManagementCard />);
        await userEvent.type(screen.getByRole('combobox', { name: 'User' }), 'Late Comer');
        expect(await screen.findByRole('option', { name: 'Late Comer, x7@tpfwb.test (ID: 102)', hidden: true })).toBeInTheDocument();
    });
});
