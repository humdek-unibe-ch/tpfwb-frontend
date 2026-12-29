/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { PAGE_CAN_BE_RESTORED_TEXT } from '../../../shared/deleted-items';

const mutate = vi.hoisted(() => vi.fn());
vi.mock('../../../../../../hooks/mutations/useDeletePageMutation', () => ({ useDeletePageMutation: () => ({ mutate, isPending: false }) }));

import { DeletePageDialog } from '../DeletePageDialog';

describe('DeletePageDialog', () => {
    it('says the page can be restored, and deletes only after its keyword was typed', async () => {
        renderWithProviders(<DeletePageDialog pageId={7} keyword="about" onClose={vi.fn()} onDeleted={vi.fn()} />);
        expect(screen.getByText(PAGE_CAN_BE_RESTORED_TEXT, { exact: false })).toBeInTheDocument();
        const remove = screen.getByRole('button', { name: 'Delete page' });
        await userEvent.type(screen.getByRole('textbox', { name: 'Page keyword to confirm' }), 'abou');
        expect(remove).toBeDisabled();
        await userEvent.type(screen.getByRole('textbox', { name: 'Page keyword to confirm' }), 't');
        await userEvent.click(remove);
        expect(mutate).toHaveBeenCalledExactlyOnceWith(7);
    });
});
