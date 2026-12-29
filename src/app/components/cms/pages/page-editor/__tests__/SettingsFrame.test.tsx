/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { type ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { SettingsFrame } from '../SettingsFrame';

function renderFrame(over: Partial<ComponentProps<typeof SettingsFrame>> = {}) {
    const props = {
        icon: null,
        name: 'parent-name',
        kind: 'text-input',
        isUnsaved: false,
        canEdit: true,
        onSave: vi.fn(),
        menu: [],
        isSaving: false,
        children: (query: string) => <div>{`fields for "${query}"`}</div>,
        ...over,
    };
    renderWithProviders(<SettingsFrame {...props} />);
    return props;
}

const save = () => screen.getByRole('button', { name: 'Save' });

describe('SettingsFrame', () => {
    it('keeps Save off with the reason while nothing is unsaved', async () => {
        const { onSave } = renderFrame({ language: <span>the switch</span> });
        expect(screen.getByText('the switch')).toBeInTheDocument();
        expect(screen.getByRole('heading', { level: 2, name: 'parent-name' })).toBeInTheDocument();
        expect(screen.queryByText('Unsaved changes')).toBeNull();
        expect(save()).toHaveAttribute('aria-disabled', 'true');
        expect(save()).toHaveAttribute('data-variant', 'default');
        fireEvent.click(save());
        expect(onSave).not.toHaveBeenCalled();
        await userEvent.hover(save());
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Nothing to save');
    });

    it('marks unsaved text, saves, and offers the rest in the dots', async () => {
        const onDelete = vi.fn();
        const { onSave } = renderFrame({
            isUnsaved: true, menu: [{ label: 'Delete this section for good', onClick: onDelete, isDanger: true }],
        });
        expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
        expect(save()).toHaveAttribute('data-variant', 'filled');
        fireEvent.click(save());
        expect(onSave).toHaveBeenCalledTimes(1);

        await userEvent.click(screen.getByRole('button', { name: 'More for these settings' }));
        fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete this section for good' }));
        expect(onDelete).toHaveBeenCalledTimes(1);
    });

    it('hands on what is searched, goes there with /, says so in a tooltip, and Esc clears it', async () => {
        renderFrame();
        fireEvent.keyDown(document.body, { key: '/' });
        const search = screen.getByRole('searchbox', { name: 'Search fields' });
        expect(search).toHaveFocus();
        await userEvent.hover(search);
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Search the fields below by name or help ( / )');
        await userEvent.type(search, 'hold/er');
        expect(screen.getByText('fields for "hold/er"')).toBeInTheDocument();
        await userEvent.keyboard('{Escape}');
        expect(search).toHaveValue('');
        expect(screen.getByText('fields for ""')).toBeInTheDocument();
    });

    it('shows a reader no Save, no mark and no dots, and on a phone Back', () => {
        renderFrame({ canEdit: false, isUnsaved: true });
        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.queryByText('Unsaved changes')).toBeNull();

        const onBack = vi.fn();
        renderFrame({ onBack, name: 'other' });
        fireEvent.click(screen.getByRole('button', { name: 'Back' }));
        expect(onBack).toHaveBeenCalledTimes(1);
    });
});
