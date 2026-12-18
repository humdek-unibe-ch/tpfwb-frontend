/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { DataTableEditorModal } from '../DataTableEditorModal';

Element.prototype.scrollIntoView = vi.fn();

vi.mock('../../../../../../hooks/useData', () => ({
  useTableColumns: () => ({
    data: {
      columns: [
        { fieldKey: 'title', displayName: 'Title', isFile: false, id: 2, locked: false, standard: false },
      ],
    },
  }),
  useDeleteColumns: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateColumnDisplayName: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateTableDisplayName: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRestoreDataColumn: () => ({ mutate: vi.fn(), isPending: false }),
}));

describe('DataTableEditorModal rights', () => {
  it('renaming columns only', () => {
    renderWithProviders(
      <DataTableEditorModal
        open
        onClose={vi.fn()}
        formId={1}
        tableName="qa_people"
        displayName="People"
        canRenameTable={false}
        canRenameColumns={true}
        canDeleteColumns={false}
      />,
    );

    expect(screen.queryByRole('textbox', { name: 'Data table display label' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Display label for column title' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Selected Columns' })).not.toBeInTheDocument();
  });
});
