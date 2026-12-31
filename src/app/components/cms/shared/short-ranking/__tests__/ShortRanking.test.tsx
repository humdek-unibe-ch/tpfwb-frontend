/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ShortRanking } from '../ShortRanking';

const TWO = [
    { key: 'diary', name: 'diary', href: '/admin/pages/diary', detail: '/diary', values: [4210, 610] },
    { key: 'home', name: 'home', detail: '/', values: [2100, 400] },
];

describe('ShortRanking', () => {
    it('makes a name with href a link and a name without href text', () => {
        renderWithProviders(
            <ShortRanking
                title="Top pages"
                nameLabel="Page"
                detailLabel="Address"
                valueLabels={['Views', 'Visitors']}
                entries={TWO}
                emptyText="No page views in these days."
            />,
        );
        expect(screen.getAllByRole('link', { name: 'diary' }).length).toBeGreaterThan(0);
        expect(screen.getAllByRole('link', { name: 'diary' })[0]).toHaveAttribute('href', '/admin/pages/diary');
        expect(screen.getAllByText('home').some((node) => node.closest('a') === null)).toBe(true);
    });

    it('shows the empty text and no table when there is no entry', () => {
        renderWithProviders(
            <ShortRanking
                title="Top pages"
                nameLabel="Page"
                valueLabels={['Views']}
                entries={[]}
                emptyText="No page views in these days."
            />,
        );
        expect(screen.getByText('No page views in these days.')).toBeInTheDocument();
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('has no column for the detail when none is given', () => {
        renderWithProviders(
            <ShortRanking
                title="Traffic sources"
                nameLabel="Website"
                valueLabels={['Views']}
                entries={[{ key: 'uni', name: 'www.university.test', values: [120] }]}
                emptyText="No visits from other websites in these days."
            />,
        );
        expect(screen.queryByRole('columnheader', { name: 'Address' })).not.toBeInTheDocument();
        expect(screen.getByRole('columnheader', { name: 'Website' })).toBeInTheDocument();
    });

    it('draws a bar of 0 when the largest value is 0, without NaN', () => {
        const { container } = renderWithProviders(
            <ShortRanking
                title="Top pages"
                nameLabel="Page"
                valueLabels={['Views']}
                entries={[{ key: 'empty', name: 'empty', values: [0] }]}
                emptyText="No page views in these days."
            />,
        );
        expect(container.textContent).not.toContain('NaN');
        const bars = container.querySelectorAll('[role="progressbar"]');
        expect(bars.length).toBeGreaterThan(0);
        for (const bar of bars) {
            expect(bar.getAttribute('aria-valuenow') ?? bar.querySelector('[aria-valuenow]')?.getAttribute('aria-valuenow')).not.toBe('NaN');
        }
    });
});
