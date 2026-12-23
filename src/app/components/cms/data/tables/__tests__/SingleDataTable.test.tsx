/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import SingleDataTable from '../SingleDataTable';

// jsdom has no layout, so it lacks scrollIntoView, which Mantine's option lists call from a timer.
Element.prototype.scrollIntoView = vi.fn();

const getDataRows = vi.fn();
const getTableColumns = vi.fn();

vi.mock('../../../../../../api/admin/data.api', () => ({
  AdminDataApi: {
    getDataRows: (...args: unknown[]) => getDataRows(...args),
    getTableColumns: (...args: unknown[]) => getTableColumns(...args),
    deleteRecord: vi.fn(),
    deleteTable: vi.fn(),
    exportTable: vi.fn(),
    downloadAllFiles: vi.fn(),
    eraseTable: vi.fn(),
    excludeRecord: vi.fn(),
    includeRecord: vi.fn(),
  },
}));

vi.mock('../../../../../../hooks/useDataTableOptionLabelMaps', () => ({
  useDataTableOptionLabelMaps: () => ({ data: {} }),
}));

vi.mock('../../../../../../hooks/useLanguages', () => ({
  usePublicLanguages: () => ({ languages: [] }),
}));

vi.mock('../../modals/DataTableEditorModal', () => ({ DataTableEditorModal: () => null }));
vi.mock('../../modals/ConfirmDeleteTableModal', () => ({ ConfirmDeleteTableModal: () => null }));
vi.mock('../../modals/ExportDataTableModal', () => ({ ExportDataTableModal: () => null }));
vi.mock('../../modals/EraseTableModal', () => ({ EraseTableModal: () => null }));
vi.mock('../../modals/RecordExclusionModal', () => ({ RecordExclusionModal: () => null }));
vi.mock('../../modals/AdminDataHistoryModal', () => ({ AdminDataHistoryModal: () => null }));

function pageRows(count: number): Array<Record<string, unknown>> {
  return Array.from({ length: count }, (_, index) => ({
    record_id: index + 1,
    public_id: `3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b${String(index).padStart(2, '0')}`,
    name: `Person ${index + 1}`,
  }));
}

describe('SingleDataTable', () => {
  beforeEach(() => {
    getDataRows.mockReset();
    getTableColumns.mockReset();
    getTableColumns.mockResolvedValue({
      columns: [
        { fieldKey: 'record_id', displayName: 'Record ID', isFile: false },
        { fieldKey: 'name', displayName: 'Name', isFile: false },
      ],
    });
    getDataRows.mockImplementation(async (params: { page?: number; page_size?: number }) => {
      const page = params.page ?? 1;
      const pageSize = params.page_size ?? 25;
      return {
        rows: pageRows(Math.min(pageSize, 120 - (page - 1) * pageSize)),
        optionLabelMaps: {},
        pagination: { page, page_size: pageSize, total: 120 },
      };
    });
  });

  it('asks the server for a page', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <SingleDataTable
        formId={1}
        tableName="qa_people"
        displayName="People"
        selectedUserId={-1}
        showDeletedRows={false}
        selectedLanguageId={2}
      />,
    );

    await waitFor(() => expect(getDataRows).toHaveBeenCalled());
    expect(await screen.findByText('Person 1')).toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: 'Rows per page' }));
    await user.click(await screen.findByRole('option', { name: '50', hidden: true }));

    const pageTwo = await screen.findAllByRole('button', { name: '2' });
    await user.click(pageTwo[0]);

    await user.click(screen.getByRole('button', { name: 'Sort by Name' }));

    await waitFor(() => {
      expect(getDataRows).toHaveBeenCalledWith(
        expect.objectContaining({
          table_name: 'qa_people',
          page: 2,
          page_size: 50,
          sort: 'name',
          direction: 'asc',
        }),
      );
    });
  });

  it('searches on the server', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <SingleDataTable
        formId={1}
        tableName="qa_people"
        displayName="People"
        selectedUserId={-1}
        showDeletedRows={false}
        selectedLanguageId={2}
      />,
    );

    await waitFor(() => expect(getDataRows).toHaveBeenCalled());
    getDataRows.mockClear();

    const box = await screen.findByRole('textbox', { name: 'Search table data' });
    await user.type(box, 'Person 9');

    await waitFor(
      () => {
        expect(getDataRows).toHaveBeenCalledWith(
          expect.objectContaining({ q: 'Person 9', page: 1 }),
        );
      },
      { timeout: 2000 },
    );

    await user.clear(box);
    await user.type(box, 'P');

    await waitFor(
      () => {
        const lastCall = getDataRows.mock.calls.at(-1)?.[0] as Record<string, unknown>;
        expect(lastCall).toEqual(expect.not.objectContaining({ q: expect.anything() }));
      },
      { timeout: 2000 },
    );
  });
});
