/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { BlockCard } from '../BlockCard';

describe('BlockCard', () => {
    it('is a region named by its title, with the given link', () => {
        renderWithProviders(
            <BlockCard title="People" link={{ label: 'Scheduled Jobs', href: '/admin/scheduled-jobs' }}>
                One sentence.
            </BlockCard>,
        );
        expect(screen.getByRole('region', { name: 'People' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Scheduled Jobs' })).toHaveAttribute('href', '/admin/scheduled-jobs');
    });

    it('has no link when none is given', () => {
        renderWithProviders(<BlockCard title="People">One sentence.</BlockCard>);
        expect(screen.getByRole('region', { name: 'People' })).toBeInTheDocument();
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    it('keeps a long title as the name of the region', () => {
        const title = 'People who signed in and sent entries today, counted without the test participants';
        renderWithProviders(<BlockCard title={title}>One sentence.</BlockCard>);
        expect(screen.getByRole('region', { name: title })).toBeInTheDocument();
    });
});
