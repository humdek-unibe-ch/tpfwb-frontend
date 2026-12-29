/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { type ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { TreeBar } from '../TreeBar';

function renderBar(over: Partial<ComponentProps<typeof TreeBar>> = {}) {
    const props = {
        count: 13,
        query: 'parent',
        onQuery: vi.fn(),
        match: { index: 2, total: 5 },
        onStep: vi.fn(),
        isAllFolded: false,
        onFoldAll: vi.fn(),
        onUnfoldAll: vi.fn(),
        canEdit: true,
        onAdd: vi.fn(),
        onRefresh: vi.fn(),
        isRefreshing: false,
        isPhone: false,
        onStartTicking: vi.fn(),
        ticking: null,
        ...over,
    };
    const { unmount } = renderWithProviders(<TreeBar {...props} />);
    return { ...props, unmount };
}

const search = () => screen.getByRole('searchbox', { name: 'Search sections' });

describe('TreeBar', () => {
    it('steps through the matches with Enter and Shift+Enter and clears with Esc', () => {
        const { onStep, onQuery } = renderBar();
        expect(screen.getByRole('status')).toHaveTextContent('2 of 5');
        fireEvent.keyDown(search(), { key: 'Enter' });
        expect(onStep).toHaveBeenLastCalledWith(1);
        fireEvent.keyDown(search(), { key: 'Enter', shiftKey: true });
        expect(onStep).toHaveBeenLastCalledWith(-1);
        // `fireEvent` answers false when the key was taken, so nothing behind the field closes too.
        expect(fireEvent.keyDown(search(), { key: 'Escape' })).toBe(false);
        expect(onQuery).toHaveBeenCalledExactlyOnceWith('');
    });

    it('says when nothing is found, and leaves Esc alone when nothing is typed', () => {
        const { unmount } = renderBar({ match: { index: 0, total: 0 } });
        expect(screen.getByRole('status')).toHaveTextContent('0 of 0');
        expect(screen.getByRole('button', { name: 'Next match' })).toBeDisabled();
        unmount();

        const { onQuery } = renderBar({ query: '', match: null });
        expect(screen.queryByRole('button', { name: 'Next match' })).toBeNull();
        expect(fireEvent.keyDown(search(), { key: 'Escape' })).toBe(true);
        expect(onQuery).not.toHaveBeenCalled();
    });

    it('folds or unfolds everything, adds, and starts ticking from the dots', async () => {
        const props = renderBar({ query: '', match: null });
        fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }));
        expect(props.onFoldAll).toHaveBeenCalledTimes(1);
        const add = screen.getByRole('button', { name: 'Add' });
        expect(add).toHaveAttribute('data-variant', 'default');
        fireEvent.click(add);
        expect(props.onAdd).toHaveBeenCalledTimes(1);
        await userEvent.click(screen.getByRole('button', { name: 'More for the sections' }));
        await userEvent.click(await screen.findByRole('menuitem', { name: 'Select sections' }));
        expect(props.onStartTicking).toHaveBeenCalledTimes(1);
    });

    it('puts the ticking bar in the place of the search', () => {
        const ticking = {
            count: 0, isAll: false, onAll: vi.fn(), onNone: vi.fn(), onRemove: vi.fn(), onLeave: vi.fn(),
        };
        renderBar({ ticking });
        expect(screen.queryByRole('searchbox')).toBeNull();
        const bar = within(screen.getByRole('region', { name: 'Bulk actions' }));
        expect(bar.getByText('0 selected')).toBeInTheDocument();
        expect(bar.getByRole('button', { name: 'Remove' })).toBeDisabled();
        fireEvent.click(bar.getByRole('button', { name: 'Select all' }));
        expect(ticking.onAll).toHaveBeenCalledTimes(1);
        fireEvent.click(bar.getByRole('button', { name: 'Stop selecting' }));
        expect(ticking.onLeave).toHaveBeenCalledTimes(1);
    });

    it('offers a reader neither Add nor ticking', async () => {
        renderBar({ canEdit: false, isAllFolded: true });
        expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
        expect(screen.getByRole('button', { name: 'Expand all' })).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'More for the sections' }));
        await screen.findByRole('menu');
        expect(screen.getAllByRole('menuitem').map((entry) => entry.textContent)).toEqual(['Refresh']);
    });
});
