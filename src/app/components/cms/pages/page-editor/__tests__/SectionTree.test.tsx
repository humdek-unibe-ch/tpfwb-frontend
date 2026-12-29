/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { type ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { SectionTree } from '../SectionTree';
import { rowHandlers, section } from './editor-fixtures';

// a(b, c(d)), e
const tree = [
    section(1, 'a', { children: [section(2, 'b'), section(3, 'c', { children: [section(4, 'd')] })] }),
    section(5, 'e'),
];

function renderTree(over: Partial<ComponentProps<typeof SectionTree>> = {}) {
    const props = {
        sections: tree,
        open: null,
        folded: [],
        ticked: null,
        matches: [],
        currentMatch: null,
        query: '',
        isPhone: false,
        canEdit: true,
        isAllowed: () => true,
        hrefOf: (item: number | 'page' | null) => `?section=${item}`,
        onMove: vi.fn(),
        onOpenPage: vi.fn(),
        onAddFirst: vi.fn(),
        handlers: rowHandlers(),
        ...over,
    };
    renderWithProviders(<SectionTree {...props} />);
    return props;
}

const names = () =>
    within(screen.getByRole('list', { name: 'Sections' })).getAllByRole('link').map((link) => link.textContent);

describe('SectionTree', () => {
    it('lists the sections from top to bottom below the page settings', () => {
        const { handlers } = renderTree();
        expect(names()).toEqual(['a', 'b', 'c', 'd', 'e']);
        expect(screen.getAllByRole('link')[0]).toHaveTextContent('Page settings');
        fireEvent.click(screen.getByRole('link', { name: 'd' }));
        expect(handlers.onOpen).toHaveBeenCalledExactlyOnceWith(4);
    });

    it('leaves out what is inside a folded section', () => {
        const { handlers } = renderTree({ folded: [3] });
        expect(names()).toEqual(['a', 'b', 'c', 'e']);
        const fold = screen.getByRole('button', { name: 'Expand c' });
        expect(fold).toHaveAttribute('aria-expanded', 'false');
        fireEvent.click(fold);
        expect(handlers.onFold).toHaveBeenCalledExactlyOnceWith(3);
    });

    it('offers the first section on an empty page', () => {
        const { onAddFirst } = renderTree({ sections: [] });
        expect(screen.getByText('No sections yet')).toBeInTheDocument();
        expect(screen.getByText('Add your first section to get started')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Add section' }));
        expect(onAddFirst).toHaveBeenCalledTimes(1);
    });

    it('offers a reader nothing on an empty page', () => {
        renderTree({ sections: [], canEdit: false });
        expect(screen.getByText('No sections yet')).toBeInTheDocument();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('marks the page settings while they are open and brings what is found into view', () => {
        const intoView = vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(() => {});
        const { onOpenPage } = renderTree({ open: 'page', matches: [4], currentMatch: 4, query: 'd' });
        const page = screen.getByRole('link', { name: 'Page settings' });
        expect(page).toHaveAttribute('aria-current', 'true');
        expect(page).toHaveAttribute('href', '?section=page');
        fireEvent.click(page);
        expect(onOpenPage).toHaveBeenCalledTimes(1);
        expect(intoView.mock.instances).toEqual([document.querySelector('[data-section-row="4"]')]);
        intoView.mockRestore();
    });
});
