/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { PreviewModeToggle } from '../PreviewModeToggle';

const PUBLISHED = 'Published: showing published content, click to show draft';
const DRAFTS = 'Drafts: showing draft content, click to show published';

describe.each(['rail', 'row', 'bar'] as const)('PreviewModeToggle, form %s', (form) => {
    it('says "Published" when preview is off', () => {
        renderWithProviders(<PreviewModeToggle form={form} />);
        const button = screen.getByRole('button', { name: PUBLISHED });
        expect(button).toHaveAttribute('aria-pressed', 'false');
        expect(button).toHaveTextContent('Published');
        expect(button).toHaveAttribute('data-tone', 'normal');
    });

    it('says "Drafts" in the tone of drafts when preview is on', () => {
        renderWithProviders(<PreviewModeToggle form={form} />, { previewMode: true });
        const button = screen.getByRole('button', { name: DRAFTS });
        expect(button).toHaveAttribute('aria-pressed', 'true');
        expect(button).toHaveTextContent('Drafts');
        expect(button).toHaveAttribute('data-tone', 'drafts');
    });

    it('changes with one click', async () => {
        renderWithProviders(<PreviewModeToggle form={form} />);
        await userEvent.click(screen.getByRole('button', { name: PUBLISHED }));
        expect(screen.getByRole('button', { name: DRAFTS })).toHaveTextContent('Drafts');
    });
});
