/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { act, renderHook, waitFor } from '@testing-library/react';
import { notifications } from '@mantine/notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { delay } from 'msw';
import { http, HttpResponse } from 'msw/http';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IDisplaySettings, IDisplaySettingsPatch } from '@tpfwb/shared';
import { useImpersonationStore } from '../../app/store/impersonation.store';
import { REACT_QUERY_CONFIG } from '../../config/react-query.config';
import { userDataEnvelope } from '../../test-utils/userData';
import { server } from '../../test-utils/msw/server';
import type { IUserDataResponse } from '../../types/auth/jwt-payload.types';
import { useDisplaySettings } from '../useDisplaySettings';

const { USER_DATA } = REACT_QUERY_CONFIG.QUERY_KEYS;

let bodies: IDisplaySettingsPatch[] = [];

function mount() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    queryClient.setQueryData(USER_DATA, userDataEnvelope());
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useDisplaySettings(), { wrapper });
    const cached = (): IDisplaySettings | undefined => queryClient.getQueryData<IUserDataResponse>(USER_DATA)?.data.display;
    return { queryClient, result, cached };
}

/** Answers as the server does: every change is merged into what was saved before. */
function answerSaves(): void {
    let saved = userDataEnvelope().data.display;
    server.use(
        http.put('*/api/auth/user/display-settings', async ({ request }) => {
            const patch = (await request.json()) as IDisplaySettingsPatch;
            bodies.push(patch);
            await delay(50);
            saved = { ...saved, ...patch, admin: { ...saved.admin, ...patch.admin } };
            return HttpResponse.json(userDataEnvelope(saved));
        }),
    );
}

beforeEach(() => {
    bodies = [];
});

afterEach(() => {
    useImpersonationStore.getState().clear();
    vi.restoreAllMocks();
});

describe('useDisplaySettings', () => {
    it('shows the choice at once', async () => {
        answerSaves();
        const { queryClient, result, cached } = mount();

        act(() => result.current.save({ admin: { accent: 'teal' } }));

        await waitFor(() => expect(cached()?.admin.accent).toBe('teal'));
        expect(cached()?.admin.layout).toBe('rail');
        expect(queryClient.isMutating()).toBe(1);

        await waitFor(() => expect(queryClient.isMutating()).toBe(0));
        expect(bodies).toEqual([{ admin: { accent: 'teal' } }]);
        expect(cached()?.admin.accent).toBe('teal');
    });

    it('goes back when it fails', async () => {
        const show = vi.spyOn(notifications, 'show').mockReturnValue('id');
        server.use(
            http.put('*/api/auth/user/display-settings', async () => {
                await delay(100);
                return HttpResponse.json({}, { status: 500 });
            }),
        );
        const { queryClient, result, cached } = mount();

        act(() => result.current.save({ admin: { accent: 'teal' } }));

        await waitFor(() => expect(cached()?.admin.accent).toBe('teal'));
        await waitFor(() => expect(queryClient.isMutating()).toBe(0));
        expect(cached()?.admin.accent).toBe('ink');
        expect(show).toHaveBeenCalledTimes(1);
        expect(show).toHaveBeenCalledWith(expect.objectContaining({ message: 'Your display settings could not be saved.' }));
    });

    it('sends nothing while acting as another person', async () => {
        answerSaves();
        useImpersonationStore.getState().setActive({ targetEmail: 'qa.other@tpfwb.test' });
        const { queryClient, result, cached } = mount();

        expect(result.current.canSave).toBe(false);
        act(() => result.current.save({ admin: { accent: 'teal' } }));
        await act(() => delay(30));

        expect(queryClient.isMutating()).toBe(0);
        expect(bodies).toHaveLength(0);
        expect(cached()?.admin.accent).toBe('ink');
    });

    it('never shows the first of two quick changes without the second', async () => {
        answerSaves();
        const { queryClient, result, cached } = mount();
        const seen: Array<string | null | undefined> = [];

        act(() => {
            result.current.save({ admin: { accent: 'teal' } });
            result.current.save({ color_scheme: 'dark' });
        });
        await waitFor(() => expect(cached()?.color_scheme).toBe('dark'));
        queryClient.getQueryCache().subscribe(() => seen.push(cached()?.color_scheme));
        await waitFor(() => expect(queryClient.isMutating()).toBe(0));

        expect(bodies).toEqual([{ admin: { accent: 'teal' } }, { color_scheme: 'dark' }]);
        expect(seen.length).toBeGreaterThan(0);
        expect(seen.every((scheme) => scheme === 'dark')).toBe(true);
        expect(cached()?.admin.accent).toBe('teal');
    });
});
