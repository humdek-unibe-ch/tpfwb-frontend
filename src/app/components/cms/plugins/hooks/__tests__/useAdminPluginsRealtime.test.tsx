/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Admin plugins listen on the one stream via realtimeHost — no own EventSource.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { type ReactNode } from 'react';
import { renderHook, act } from '@testing-library/react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { createTestQueryClient } from '../../../../../../test-utils/renderWithProviders';
import {
    dispatchRealtimeEvent,
    resetRealtimeHost,
} from '../../../../../../utils/realtimeHost';

const { authStatus, router, subscribeSharedSse } = vi.hoisted(() => ({
    authStatus: { isAuthenticated: true, user: null as { id: string } | null },
    router: { refresh: vi.fn(), replace: vi.fn() },
    subscribeSharedSse: vi.fn(() => () => {}),
}));

vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('../../../../../../hooks/useUserData', () => ({ useAuthStatus: () => authStatus }));
vi.mock('../../../../../../utils/shared-sse', () => ({
    subscribeSharedSse,
    reconnectSharedSse: vi.fn(),
}));

import { useAdminPluginsRealtime } from '../useAdminPluginsRealtime';

function makeWrapper(client: QueryClient) {
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };
}

beforeEach(() => {
    authStatus.isAuthenticated = true;
    subscribeSharedSse.mockClear();
    router.refresh.mockClear();
    resetRealtimeHost();
});

afterEach(() => {
    resetRealtimeHost();
});

describe('useAdminPluginsRealtime — no own stream', () => {
    it('does not open a stream of its own; plugin-state invalidates operations', () => {
        const client = createTestQueryClient();
        const invalidate = vi.spyOn(client, 'invalidateQueries');

        renderHook(() => useAdminPluginsRealtime(), { wrapper: makeWrapper(client) });

        expect(subscribeSharedSse).not.toHaveBeenCalled();

        act(() => {
            dispatchRealtimeEvent('plugin-state', {
                pluginId: 'tpfwb-pl-survey_js',
                change: 'enabled',
            });
        });

        const keys = invalidate.mock.calls.map((call) =>
            JSON.stringify((call[0] as { queryKey?: unknown } | undefined)?.queryKey),
        );
        expect(keys).toContain(JSON.stringify(['admin-plugins']));
        expect(keys).toContain(JSON.stringify(['admin-plugin-operations']));
    });

    it('plugin-operation-progress invalidates only the operations query', () => {
        const client = createTestQueryClient();
        const invalidate = vi.spyOn(client, 'invalidateQueries');

        renderHook(() => useAdminPluginsRealtime(), { wrapper: makeWrapper(client) });

        act(() => {
            dispatchRealtimeEvent('plugin-operation-progress', {
                operationId: 'op-1',
                percent: 40,
            });
        });

        const keys = invalidate.mock.calls.map((call) =>
            JSON.stringify((call[0] as { queryKey?: unknown } | undefined)?.queryKey),
        );
        expect(keys).toEqual([JSON.stringify(['admin-plugin-operations'])]);
        expect(router.refresh).not.toHaveBeenCalled();
    });
});
