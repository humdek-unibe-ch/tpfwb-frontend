/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../test-utils/renderWithProviders';

const state = vi.hoisted(() => ({ hasAdminAccess: false, debug: true }));

vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ hasAdminAccess: () => state.hasAdminAccess }) }));
vi.mock('../../../hooks/useAppNavigation', () => ({ useAppNavigation: () => ({ headerMenu: null, navigation: null }) }));
vi.mock('../../../hooks/useSystemText', () => ({ useSystemText: () => (key: string) => key }));
vi.mock('../../components/frontend/navigation/WebStartupRedirect', () => ({ WebStartupRedirect: () => null }));
vi.mock('../../../config/debug.config', async (importOriginal) => {
    const original = await importOriginal<{ DEBUG_CONFIG: object }>();
    return {
        ...original,
        DEBUG_CONFIG: { ...original.DEBUG_CONFIG, get enabled() { return state.debug; } },
    };
});

import SlugShell from '../SlugLayout/SlugShell';

const debugButton = () => screen.queryByRole('button', { name: 'Debug Menu' });

describe('the debug button on a public page (F153)', () => {
    beforeEach(() => {
        state.debug = true;
        state.hasAdminAccess = false;
    });

    it('is not there for a visitor or a participant', () => {
        renderWithProviders(<SlugShell isHeadless>content</SlugShell>);
        expect(screen.getByText('content')).toBeInTheDocument();
        expect(debugButton()).toBeNull();
    });

    it('is there for a person who may open the admin, while debug is on', () => {
        state.hasAdminAccess = true;
        const { unmount } = renderWithProviders(<SlugShell isHeadless>content</SlugShell>);
        expect(debugButton()).toBeInTheDocument();
        unmount();

        state.debug = false;
        renderWithProviders(<SlugShell isHeadless>content</SlugShell>);
        expect(debugButton()).toBeNull();
    });
});
