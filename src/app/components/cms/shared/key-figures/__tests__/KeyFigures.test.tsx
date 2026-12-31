/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { KeyFigures } from '../KeyFigures';

describe('KeyFigures', () => {
    it('writes a number with a thousands comma', () => {
        renderWithProviders(
            <KeyFigures groups={[{ figures: [{ value: 9840, label: 'page views' }] }]} />,
        );
        expect(screen.getByText('9,840')).toBeInTheDocument();
        expect(screen.getByText('page views')).toBeInTheDocument();
    });

    it('makes a hint a button named by the hint', () => {
        const hint = 'Each day counts anew: who comes on three days counts three times.';
        renderWithProviders(
            <KeyFigures
                groups={[{ figures: [{ value: 1512, label: 'visitors', hint }] }]}
            />,
        );
        expect(screen.getByText('1,512')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: hint })).toBeInTheDocument();
    });
});
