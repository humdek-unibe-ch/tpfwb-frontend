/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { StatusBar, type IStatusBarPart } from '../StatusBar';

const FOUR: IStatusBarPart[] = [
    { key: 'done', label: 'done', count: 96, color: 'green' },
    { key: 'queued', label: 'queued', count: 22, color: 'blue' },
    { key: 'failed', label: 'failed', count: 4, color: 'red', isBad: true },
    { key: 'skipped', label: 'skipped', count: 2, color: 'gray' },
];

describe('StatusBar', () => {
    it('names every part in the bar and lists them', () => {
        renderWithProviders(<StatusBar label="Due today" parts={FOUR} />);
        expect(screen.getByRole('img')).toHaveAttribute(
            'aria-label',
            'Due today: 96 done, 22 queued, 4 failed, 2 skipped',
        );
        expect(screen.getAllByRole('listitem')).toHaveLength(4);
    });

    it('draws an empty bar and no list when there is no part', () => {
        renderWithProviders(<StatusBar label="Due today" parts={[]} />);
        expect(screen.getByRole('img')).toHaveAttribute('aria-label', 'Due today: none');
        expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
        expect(screen.queryByRole('list')).not.toBeInTheDocument();
    });

    it('does not draw a part whose count is 0', () => {
        renderWithProviders(
            <StatusBar
                label="Due today"
                parts={[
                    { key: 'done', label: 'done', count: 96, color: 'green' },
                    { key: 'failed', label: 'failed', count: 0, color: 'red', isBad: true },
                ]}
            />,
        );
        expect(screen.getByRole('img')).toHaveAttribute('aria-label', 'Due today: 96 done');
        expect(screen.getAllByRole('listitem')).toHaveLength(1);
        expect(screen.queryByText('0 failed')).not.toBeInTheDocument();
    });
});
