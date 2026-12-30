/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { MantineProvider } from '@mantine/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NO_MENU_TRANSITIONS } from '../../../../test-utils/mantineTestTheme';

const auth = vi.hoisted(() => ({ isAuthenticated: false, isLoading: false }));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));
vi.mock('@refinedev/core', () => ({
    useLogout: () => ({ mutate: vi.fn() }),
}));
vi.mock('../../../../hooks/useUserData', () => ({
    useAuthStatus: () => ({ isAuthenticated: auth.isAuthenticated, isLoading: auth.isLoading }),
    useAuthUser: () => ({ user: auth.isAuthenticated ? { name: 'QA User', email: 'qa.user@tpfwb.test' } : null }),
}));
vi.mock('../common/ThemeToggle', () => ({ ThemeToggle: () => null }));
vi.mock('../../../../hooks/useSystemText', () => ({
    useSystemText: () => (key: string) => key,
}));

import { GuestVisitContext } from '../../contexts/GuestVisitContext';
import { AuthButton } from './AuthButton';

describe('AuthButton texts', () => {
    it('shows Log in to a guest at once, and waits when a session came with the page', () => {
        auth.isLoading = true;
        const draw = (isGuestVisit: boolean) => render(
            <MantineProvider><GuestVisitContext.Provider value={isGuestVisit}><AuthButton /></GuestVisitContext.Provider></MantineProvider>,
        );
        const { unmount } = draw(true);
        expect(screen.getByRole('button', { name: 'web.account_menu.login' })).toBeInTheDocument();
        unmount();
        draw(false);
        expect(screen.queryByRole('button')).toBeNull();
        auth.isLoading = false;
    });

    it('names Login, Profile and Logout from the system texts', async () => {
        auth.isAuthenticated = false;
        const { unmount } = render(
            <MantineProvider theme={NO_MENU_TRANSITIONS}>
                <AuthButton />
            </MantineProvider>,
        );
        expect(screen.getByRole('button', { name: 'web.account_menu.login' })).toBeInTheDocument();
        unmount();

        auth.isAuthenticated = true;
        const user = userEvent.setup();
        render(
            <MantineProvider theme={NO_MENU_TRANSITIONS}>
                <AuthButton />
            </MantineProvider>,
        );
        const trigger = screen.getByRole('button', { name: /QA User/ });
        // On a phone the visible name is hidden; this text names the button there.
        expect(trigger.querySelector('.mantine-hidden-from-sm')).toHaveTextContent('QA User');
        await user.click(trigger);
        expect(await screen.findByRole('menuitem', { name: 'web.account_menu.profile' })).toBeInTheDocument();
        expect(screen.getByRole('menuitem', { name: 'web.account_menu.logout' })).toBeInTheDocument();
    });
});
