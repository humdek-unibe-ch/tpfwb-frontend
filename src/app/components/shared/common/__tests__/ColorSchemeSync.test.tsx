/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MantineProvider } from '@mantine/core';
import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TColorSchemeChoice } from '@tpfwb/shared';
import { COLOR_SCHEME_COOKIE } from '../../../../../config/cookie-names';
import { REACT_QUERY_CONFIG } from '../../../../../config/react-query.config';
import { useColorSchemeChoice } from '../../../../../hooks/useColorSchemeChoice';
import { server } from '../../../../../test-utils/msw/server';
import { createTestQueryClient } from '../../../../../test-utils/renderWithProviders';
import { DEFAULT_DISPLAY, userDataEnvelope } from '../../../../../test-utils/userData';
import { readCookieValue } from '../../../../../utils/auth.utils';
import { cookieColorSchemeManager } from '../../../../../utils/cookie-color-scheme-manager';
import { useImpersonationStore } from '../../../../store/impersonation.store';
import { ColorSchemeSync } from '../ColorSchemeSync';

let saves = 0;

function ChooseDark() {
    const { choose } = useColorSchemeChoice();
    return <button onClick={() => choose('dark')}>Dark</button>;
}

/** The website in a browser whose cookie says light. `account` undefined: a guest. */
async function openSite(account?: TColorSchemeChoice | null): Promise<void> {
    document.cookie = `${COLOR_SCHEME_COOKIE}=light; path=/`;
    const queryClient = createTestQueryClient();
    if (account !== undefined) {
        queryClient.setQueryData(
            REACT_QUERY_CONFIG.QUERY_KEYS.USER_DATA,
            userDataEnvelope({ ...DEFAULT_DISPLAY, color_scheme: account }),
        );
    }
    render(
        <QueryClientProvider client={queryClient}>
            <MantineProvider defaultColorScheme="auto" colorSchemeManager={cookieColorSchemeManager()}>
                <ColorSchemeSync />
                <ChooseDark />
            </MantineProvider>
        </QueryClientProvider>,
    );
    await act(async () => {
        await Promise.resolve();
    });
}

const shownMode = (): string | null => document.documentElement.getAttribute('data-mantine-color-scheme');

beforeEach(() => {
    saves = 0;
    server.use(
        http.get('*/api/auth/user-data', () => HttpResponse.json({}, { status: 401 })),
        http.put('*/api/auth/user/display-settings', () => {
            saves += 1;
            return HttpResponse.json(userDataEnvelope({ ...DEFAULT_DISPLAY, color_scheme: 'dark' }));
        }),
    );
});

afterEach(() => {
    useImpersonationStore.getState().clear();
    document.cookie = `${COLOR_SCHEME_COOKIE}=; path=/; max-age=0`;
});

describe('ColorSchemeSync', () => {
    it('keeps the mode of the browser for a person who never chose', async () => {
        await openSite(null);

        expect(shownMode()).toBe('light');
        expect(readCookieValue(COLOR_SCHEME_COOKIE)).toBe('light');
        expect(saves).toBe(0);
    });

    it('turns dark when the account says dark and the cookie light', async () => {
        await openSite('dark');

        expect(shownMode()).toBe('dark');
        expect(readCookieValue(COLOR_SCHEME_COOKIE)).toBe('dark');
        expect(saves).toBe(0);
    });

    it('changes nothing while acting as another person', async () => {
        useImpersonationStore.getState().setActive({ targetEmail: 'qa.other@tpfwb.test' });
        await openSite('dark');

        expect(shownMode()).toBe('light');
        expect(readCookieValue(COLOR_SCHEME_COOKIE)).toBe('light');
        expect(saves).toBe(0);
    });

    it('remembers the choice of a guest in the cookie and sends nothing', async () => {
        await openSite();
        await userEvent.click(screen.getByRole('button', { name: 'Dark' }));

        await waitFor(() => expect(shownMode()).toBe('dark'));
        expect(readCookieValue(COLOR_SCHEME_COOKIE)).toBe('dark');
        expect(saves).toBe(0);
    });
});
