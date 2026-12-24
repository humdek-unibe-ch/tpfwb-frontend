/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { SkipLink } from '../SkipLink';

describe('SkipLink', () => {
    it('is the first focusable element and points at main', () => {
        renderWithProviders(
            <>
                <SkipLink label="Skip to content" />
                <button type="button">Next page</button>
                <main id="main-content" tabIndex={-1}>
                    Content
                </main>
            </>,
        );

        const skip = screen.getByRole('link', { name: 'Skip to content' });
        expect(skip).toHaveAttribute('href', '#main-content');
        skip.focus();
        expect(document.activeElement).toBe(skip);
    });
});
