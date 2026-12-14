/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';

vi.mock('next/image', () => ({
    default: (props: { alt?: string; src?: string }) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img alt={props.alt ?? ''} src={typeof props.src === 'string' ? props.src : ''} />
    ),
}));

import { BrandLogo } from '../BrandLogo';

describe('BrandLogo', () => {
    it('uses the light logo and product name in light scheme', () => {
        renderWithProviders(<BrandLogo />, { colorScheme: 'light' });
        const img = screen.getByRole('img');
        expect(img).toHaveAttribute('src', '/brand/logo.svg');
        expect(img).toHaveAttribute('alt', 'TPF Workbench');
        expect(screen.getByText('TPF Workbench')).toBeInTheDocument();
    });

    it('uses the negative logo in dark scheme', () => {
        renderWithProviders(<BrandLogo />, { colorScheme: 'dark' });
        const img = screen.getByRole('img');
        expect(img).toHaveAttribute('src', '/brand/logo-negative.svg');
        expect(img).toHaveAttribute('alt', 'TPF Workbench');
    });
});
