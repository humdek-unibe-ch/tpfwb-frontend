/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { createEvent, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IEditorSection } from '../editor.types';
import { SectionRow, type ISectionRowProps } from '../SectionRow';
import { rowHandlers, section } from './editor-fixtures';

const RULE = 'relationship is not "Only parent"';
const secondParent = section(407, 'second-parent-name', { style: 'text-input', condition: [RULE] });
const overview = section(549, 'week-overview', {
    condition: ['group is Intervention', 'language is German'],
    dataSources: ['diary-entries, all entries'],
    children: [section(550, 'overview-title')],
});
const plain = section(405, 'parent-name', { style: 'text-input' });

function renderRow(item: IEditorSection, over: Partial<ISectionRowProps> = {}) {
    const handlers = rowHandlers();
    renderWithProviders(
        <SectionRow
            row={{ section: item, level: 1, parentId: null }}
            isPhone={false}
            canEdit
            isOpen={false}
            isFolded={false}
            isMatch={false}
            isCurrentMatch={false}
            query=""
            href={`?section=${item.id}`}
            handlers={handlers}
            {...over}
        />,
    );
    return handlers;
}

const buttons = () => screen.queryAllByRole('button').map((button) => button.getAttribute('aria-label'));

async function entriesOf(button: string) {
    await userEvent.click(screen.getByRole('button', { name: button }));
    const menu = await screen.findByRole('menu');
    return within(menu).getAllByRole('menuitem').map((entry) => entry.textContent);
}

describe('SectionRow', () => {
    it('shows a set condition as an icon with its sentence, and no sign where nothing is set', async () => {
        const handlers = renderRow(secondParent);
        const sign = screen.getByRole('button', { name: `Shown only when: ${RULE}` });
        expect(sign).toHaveTextContent('');
        await userEvent.click(sign);
        expect(handlers.onCondition).toHaveBeenCalledExactlyOnceWith(407);
        expect(handlers.onOpen).not.toHaveBeenCalled();

        renderRow(plain);
        expect(document.querySelectorAll('[data-section-signs]')).toHaveLength(1);
    });

    it('shows a reader both signs with every rule, and nothing that changes the page', () => {
        renderRow(overview, { canEdit: false });
        expect(screen.getAllByRole('note').map((sign) => sign.getAttribute('aria-label'))).toEqual([
            'Shown only when:\ngroup is Intervention\nlanguage is German',
            'Loads: diary-entries, all entries',
        ]);
        expect(screen.getAllByRole('note')[0]).toHaveAttribute('tabindex', '0');
        expect(buttons()).toEqual(['Collapse week-overview']);
        expect(document.querySelector('[data-grip]')).toBeNull();
    });

    it('shows all four icons, and adds near the row', async () => {
        const handlers = renderRow(overview);
        expect(buttons().slice(-4)).toEqual([
            'Condition of week-overview', 'Data source of week-overview', 'Add near week-overview', 'Remove week-overview',
        ]);
        expect(await entriesOf('Add near week-overview')).toEqual(['Add child', 'Add above', 'Add below']);
        await userEvent.click(screen.getByRole('menuitem', { name: 'Add child' }));
        expect(handlers.onAdd).toHaveBeenCalledExactlyOnceWith({ kind: 'inside', targetId: 549 });
        expect(handlers.onOpen).not.toHaveBeenCalled();
    });

    it('offers no child where none is allowed', async () => {
        renderRow(plain);
        expect(await entriesOf('Add near parent-name')).toEqual(['Add above', 'Add below']);
    });

    it('puts everything into the dots on a phone, and shows only a box while ticking', async () => {
        renderRow(overview, { isPhone: true });
        expect(buttons().at(-1)).toBe('More for week-overview');
        expect(document.querySelector('[data-grip]')).toBeNull();
        expect(await entriesOf('More for week-overview')).toEqual([
            'Add child', 'Add above', 'Add below', 'Condition', 'Data source', 'Remove',
        ]);

        const handlers = renderRow(plain, { isTicked: true });
        const box = screen.getByRole('checkbox', { name: 'Select parent-name', hidden: true });
        expect(box).toBeChecked();
        fireEvent.click(box);
        expect(handlers.onTick).toHaveBeenCalledExactlyOnceWith(405);
        expect(handlers.onOpen).not.toHaveBeenCalled();
        expect(screen.queryByRole('button', { name: 'Remove parent-name', hidden: true })).toBeNull();
    });

    it('opens with a plain click on the name or the row, and leaves Ctrl+click to the browser', () => {
        const handlers = renderRow(overview, { isOpen: true, isMatch: true, query: 'week' });
        const link = screen.getByRole('link', { name: 'week-overview' });
        expect(link).toHaveAttribute('href', '?section=549');
        expect(link).toHaveAttribute('aria-current', 'true');
        expect(link.querySelector('mark')).toHaveTextContent('week');
        expect(screen.getByRole('img', { name: '1 section inside' })).toHaveTextContent('1');

        const plainClick = createEvent.click(link);
        fireEvent(link, plainClick);
        expect(plainClick.defaultPrevented).toBe(true);
        expect(handlers.onOpen).toHaveBeenCalledExactlyOnceWith(549);

        const ctrlClick = createEvent.click(link, { ctrlKey: true });
        fireEvent(link, ctrlClick);
        expect(ctrlClick.defaultPrevented).toBe(false);
        expect(handlers.onOpen).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByText('container'));
        expect(handlers.onOpen).toHaveBeenCalledTimes(2);
    });
});
