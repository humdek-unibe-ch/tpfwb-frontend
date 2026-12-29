/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { Button, useMantineTheme } from '@mantine/core';
import { DEFAULT_ADMIN_LOOK } from '../../../../../config/admin-look.config';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { AdminLookProvider } from '../../admin-shell/look/AdminLookProvider';
import { AdminThemeProvider } from '../../admin-shell/theme/AdminThemeProvider';
import { PublicThemeScope } from '../PublicThemeScope';

function Probe({ name }: { name: string }) {
    const { primaryColor, fontFamily } = useMantineTheme();
    return <Button>{`${name}: ${primaryColor}, ${fontFamily.includes('Inter') ? 'Inter' : 'system'}`}</Button>;
}

describe('PublicThemeScope', () => {
    it("gives the website's theme back", () => {
        const { container } = renderWithProviders(
            <AdminLookProvider initialLook={{ ...DEFAULT_ADMIN_LOOK, accent: 'teal' }}>
                <AdminThemeProvider>
                    <Probe name="admin" />
                    <PublicThemeScope>
                        <Probe name="page" />
                    </PublicThemeScope>
                </AdminThemeProvider>
            </AdminLookProvider>,
        );
        expect(screen.getByRole('button', { name: 'admin: accent, Inter' })).toBeInTheDocument();
        const page = screen.getByRole('button', { name: 'page: blue, system' });
        const scope = page.closest('[data-public-theme]');
        expect(scope).toHaveAttribute('data-mantine-color-scheme', 'light');
        // The admin's height variable must not reach the page's button.
        expect(page.style.getPropertyValue('--button-height')).not.toContain('--admin-');
        const css = [...container.querySelectorAll('style')].map((style) => style.textContent).join('');
        // No weight of their own, so the contrast fixes of globals.css win as on the website.
        expect(css).toContain(':where([data-public-theme]){');
        expect(css).toContain(':where([data-public-theme][data-mantine-color-scheme="dark"]){');
    });
});
