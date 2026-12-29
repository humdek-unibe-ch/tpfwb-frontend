/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import type { IDisplaySettingsPatch } from '@tpfwb/shared';
import { DEFAULT_ADMIN_LOOK } from '../../../../../config/admin-look.config';
import { REACT_QUERY_CONFIG } from '../../../../../config/react-query.config';
import { NO_MENU_TRANSITIONS } from '../../../../../test-utils/mantineTestTheme';
import { server } from '../../../../../test-utils/msw/server';
import { createTestQueryClient, renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { DEFAULT_DISPLAY, userDataEnvelope } from '../../../../../test-utils/userData';
import { useImpersonationStore } from '../../../../store/impersonation.store';
import { AdminLookProvider } from '../../admin-shell/look/AdminLookProvider';
import { AccountMenu } from '../AccountMenu';

const { logout } = vi.hoisted(() => ({ logout: vi.fn() }));

vi.mock('@refinedev/core', () => ({ useLogout: () => ({ mutate: logout }) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }) }));

/** The bodies the browser sends to the account, in order. */
const sent: IDisplaySettingsPatch[] = [];

async function openMenu({ withName = true }: { withName?: boolean } = {}) {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(REACT_QUERY_CONFIG.QUERY_KEYS.USER_DATA, userDataEnvelope());
    renderWithProviders(
        <AdminLookProvider initialLook={DEFAULT_ADMIN_LOOK}>
            <AccountMenu withName={withName} position="top-start" />
        </AdminLookProvider>,
        { queryClient, theme: NO_MENU_TRANSITIONS },
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /QA Admin/ }));
    await screen.findByRole('radiogroup', { name: 'Colour', hidden: true });
    return user;
}

// jsdom gives every element a zero-size box, so Mantine hides the open list: hidden parts are queried too.
const choice = (name: string) => screen.getByRole('radio', { name, hidden: true });

describe('AccountMenu', () => {
    beforeEach(() => {
        sent.length = 0;
        logout.mockClear();
        useImpersonationStore.setState({ isImpersonating: false });
        server.use(
            http.put('*/api/auth/user/display-settings', async ({ request }) => {
                const patch = (await request.json()) as IDisplaySettingsPatch;
                sent.push(patch);
                return HttpResponse.json(
                    userDataEnvelope({ ...DEFAULT_DISPLAY, ...patch, admin: { ...DEFAULT_DISPLAY.admin, ...patch.admin } }),
                );
            }),
        );
    });

    it('offers menu, colour, mode, collapse, shade, profile and log out', async () => {
        const user = await openMenu();
        for (const name of ['Icon bar', 'One menu', 'Two levels', 'Ink', 'Indigo', 'Teal', 'Auto', 'Light', 'Dark']) {
            expect(choice(name)).toBeInTheDocument();
        }
        expect(choice('Icon bar')).toBeChecked();
        expect(choice('Ink')).toBeChecked();
        const groups = screen.getAllByRole('radiogroup', { hidden: true });
        expect(groups.map((group) => document.getElementById(group.getAttribute('aria-labelledby') ?? '')?.textContent)).toEqual(['Menu', 'Colour', 'Mode']);
        expect(screen.getByRole('switch', { name: 'Shade behind the open branch', hidden: true })).not.toBeChecked();
        expect(screen.getByRole('radiogroup', { name: 'Colour', hidden: true })).toBeInTheDocument();
        expect(screen.getByRole('radiogroup', { name: 'Mode', hidden: true })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Collapse the menu (Ctrl+B)', hidden: true })).not.toBeChecked();
        expect(screen.getByRole('link', { name: 'Profile', hidden: true })).toHaveAttribute('href', '/profile');
        expect(screen.queryByText('Not saved while you act as another person.')).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /log ?out/i, hidden: true }));
        expect(logout).toHaveBeenCalledWith({ redirectPath: '/login' });
    });

    it('saves the chosen colour in the account and shows it at once', async () => {
        const user = await openMenu();
        await user.click(choice('Teal'));
        expect(choice('Teal')).toBeChecked();
        await waitFor(() => expect(sent).toEqual([{ admin: { accent: 'teal' } }]));
    });

    it('saves the menu layout and the shade', async () => {
        const user = await openMenu();
        await user.click(choice('Two levels'));
        await user.click(screen.getByRole('switch', { name: 'Shade behind the open branch', hidden: true }));
        await waitFor(() => expect(sent).toEqual([{ admin: { layout: 'two' } }, { admin: { shade_branch: true } }]));
    });

    it('saves mode and collapse', async () => {
        const user = await openMenu({ withName: false });
        await user.click(choice('Dark'));
        await user.click(screen.getByRole('switch', { name: 'Collapse the menu (Ctrl+B)', hidden: true }));
        await waitFor(() => expect(sent).toEqual([{ color_scheme: 'dark' }, { admin: { menu_collapsed: true } }]));
    });

    it('says that nothing is saved while acting as another person, and sends nothing', async () => {
        useImpersonationStore.setState({ isImpersonating: true });
        const user = await openMenu();
        expect(screen.getByText('Not saved while you act as another person.')).toBeInTheDocument();
        await user.click(choice('Teal'));
        // The colour still changes in this tab.
        expect(choice('Teal')).toBeChecked();
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(sent).toEqual([]);
    });
});
