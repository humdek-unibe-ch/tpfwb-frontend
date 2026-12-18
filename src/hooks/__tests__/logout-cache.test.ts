/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Logout empties the whole React Query cache (F66, rule 3.3a), not only
 * the user envelope, the page list and the menus.
 */
import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    client: null as unknown as QueryClient,
    logout: vi.fn(),
}));

vi.mock('../../providers/query-client', () => ({ getQueryClient: () => mocks.client }));
vi.mock('../../api/auth.api', () => ({
    AuthApi: {
        logout: (...args: unknown[]) => mocks.logout(...args),
        getUserData: vi.fn(),
        login: vi.fn(),
    },
}));
vi.mock('../../utils/auth-broadcast', () => ({ broadcastAuthChange: vi.fn(), subscribeAuthBroadcast: vi.fn() }));
vi.mock('../../api/permission-wrapper.api', () => ({ permissionManager: { clearPermissions: vi.fn() } }));
vi.mock('../../api/navigation.api', () => ({
    NavigationApi: { getPagesWithLanguage: vi.fn(), getNavigation: vi.fn() },
}));

import { authProvider } from '../../providers/auth.provider';

describe('logout cache', () => {
    beforeEach(() => {
        mocks.client = new QueryClient();
        mocks.logout.mockReset().mockResolvedValue({});
        mocks.client.setQueryData(['user-data'], { id: '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b00' });
        mocks.client.setQueryData(['users', 'list'], { users: [] });
        mocks.client.setQueryData(['groups', 'list'], { groups: [] });
    });

    it('clears the whole cache', async () => {
        expect(mocks.client.getQueryCache().getAll()).toHaveLength(3);

        await expect(authProvider.logout({})).resolves.toMatchObject({ success: true });

        expect(mocks.client.getQueryCache().getAll()).toHaveLength(0);
    });
});
