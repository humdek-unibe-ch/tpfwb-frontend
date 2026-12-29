/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { UnsavedDialog } from '../UnsavedDialog';

describe('UnsavedDialog', () => {
    it('names what was changed and hands back the answer; Esc stays', () => {
        const onAnswer = vi.fn();
        renderWithProviders(<UnsavedDialog opened name="parent-name" onAnswer={onAnswer} />);
        expect(screen.getByText('You changed parent-name and did not save it.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('data-variant', 'filled');
        for (const answer of ['Stay', 'Discard', 'Save']) fireEvent.click(screen.getByRole('button', { name: answer }));
        fireEvent.keyDown(document.body, { key: 'Escape' });
        expect(onAnswer.mock.calls).toEqual([['stay'], ['discard'], ['save'], ['stay']]);
    });
});
