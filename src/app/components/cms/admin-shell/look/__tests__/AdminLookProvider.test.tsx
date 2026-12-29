/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { act, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { IAdminLook } from '@tpfwb/shared';
import { DEFAULT_ADMIN_LOOK, parseAdminLook } from '../../../../../../config/admin-look.config';
import { ADMIN_LOOK_COOKIE, IMPERSONATE_TARGET_EMAIL_COOKIE } from '../../../../../../config/cookie-names';
import { REACT_QUERY_CONFIG } from '../../../../../../config/react-query.config';
import { server } from '../../../../../../test-utils/msw/server';
import { createTestQueryClient, renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { userDataEnvelope } from '../../../../../../test-utils/userData';
import { readCookieValue } from '../../../../../../utils/auth.utils';
import { useImpersonationStore } from '../../../../../store/impersonation.store';
import { AdminLookProvider, useAdminLook } from '../AdminLookProvider';

const TEAL: IAdminLook = { ...DEFAULT_ADMIN_LOOK, accent: 'teal' };
const seen: string[] = [];
let saves = 0;

function ShowLook() {
    const { look, update } = useAdminLook();
    seen.push(look.accent);
    return <button onClick={() => update({ layout: 'two' })}>{`${look.layout} ${look.accent}`}</button>;
}

function clientWithLook(admin: IAdminLook) {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(REACT_QUERY_CONFIG.QUERY_KEYS.USER_DATA, userDataEnvelope({ color_scheme: null, admin }));
    return queryClient;
}

beforeEach(() => {
    seen.length = 0;
    saves = 0;
    server.use(
        http.put('*/api/auth/user/display-settings', () => {
            saves += 1;
            return HttpResponse.json(userDataEnvelope());
        }),
    );
});

afterEach(() => {
    useImpersonationStore.getState().clear();
    for (const name of [ADMIN_LOOK_COOKIE, IMPERSONATE_TARGET_EMAIL_COOKIE]) {
        document.cookie = `${name}=; path=/; max-age=0`;
    }
});

describe('AdminLookProvider', () => {
    it.each([['{x'], ['null'], ['[]'], ['{"layout":"three","accent":7,"menu_collapsed":"yes"}'], [undefined]])(
        'a broken cookie gives the defaults: %s',
        (raw) => {
            const look = parseAdminLook(raw);
            expect(look).toEqual({ layout: 'rail', accent: 'ink', menu_collapsed: false, shade_branch: false });
        },
    );

    it('takes the look of the account and keeps a copy in the cookie', async () => {
        renderWithProviders(
            <AdminLookProvider initialLook={DEFAULT_ADMIN_LOOK}>
                <ShowLook />
            </AdminLookProvider>,
            { queryClient: clientWithLook(TEAL) },
        );

        expect(screen.getByRole('button')).toHaveTextContent('rail teal');
        await waitFor(() => expect(parseAdminLook(readCookieValue(ADMIN_LOOK_COOKIE) ?? undefined)).toEqual(TEAL));
    });

    it('impersonating keeps the own look and saves nothing in the account', () => {
        useImpersonationStore.getState().setActive({ targetEmail: 'qa.other@tpfwb.test' });
        renderWithProviders(
            <AdminLookProvider initialLook={DEFAULT_ADMIN_LOOK}>
                <ShowLook />
            </AdminLookProvider>,
            { queryClient: clientWithLook(TEAL) },
        );
        expect(screen.getByRole('button')).toHaveTextContent('rail ink');

        act(() => screen.getByRole('button').click());

        expect(screen.getByRole('button')).toHaveTextContent('two ink');
        expect(parseAdminLook(readCookieValue(ADMIN_LOOK_COOKIE) ?? undefined)).toEqual({ ...DEFAULT_ADMIN_LOOK, layout: 'two' });
        expect(saves).toBe(0);
    });

    it('never shows the other person\'s look after a reload, before the store has read its cookie', async () => {
        document.cookie = `${IMPERSONATE_TARGET_EMAIL_COOKIE}=qa.other@tpfwb.test; path=/`;
        const tree = (
            <QueryClientProvider client={clientWithLook(TEAL)}>
                <AdminLookProvider initialLook={DEFAULT_ADMIN_LOOK}>
                    <ShowLook />
                </AdminLookProvider>
            </QueryClientProvider>
        );
        const container = document.createElement('div');
        document.body.appendChild(container);
        container.innerHTML = renderToString(tree);

        const root = await act(async () => hydrateRoot(container, tree));

        expect(container).toHaveTextContent('rail ink');
        expect(new Set(seen)).toEqual(new Set(['ink']));
        act(() => root.unmount());
        container.remove();
    });
});
