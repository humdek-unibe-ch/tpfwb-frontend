/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { PERMISSIONS } from '../../../../../../types/auth/jwt-payload.types';
import SingleDataTable from '../SingleDataTable';

Element.prototype.scrollIntoView = vi.fn();

const getDataRows = vi.fn();
const getTableColumns = vi.fn();
const held = vi.hoisted(() => ({ names: new Set<string>() }));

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

vi.mock('../../../../../../hooks/useUserData', () => ({
  useAuthUser: () => ({
    permissionChecker: { hasPermission: (name: string) => held.names.has(name) },
  }),
}));

vi.mock('../../modals/DataTableEditorModal', () => ({ DataTableEditorModal: () => null }));
vi.mock('../../modals/ConfirmDeleteTableModal', () => ({ ConfirmDeleteTableModal: () => null }));
vi.mock('../../modals/ExportDataTableModal', () => ({ ExportDataTableModal: () => null }));
vi.mock('../../modals/EraseTableModal', () => ({ EraseTableModal: () => null }));
vi.mock('../../modals/RecordExclusionModal', () => ({ RecordExclusionModal: () => null }));
vi.mock('../../modals/AdminDataHistoryModal', () => ({ AdminDataHistoryModal: () => null }));

function renderTable(tableCrud: number, canDeleteTables: boolean) {
  return renderWithProviders(
    <SingleDataTable
      formId={1}
      tableName="qa_people"
      displayName="People"
      selectedUserId={-1}
      showDeletedRows={false}
      selectedLanguageId={2}
      tableCrud={tableCrud}
      canDeleteTables={canDeleteTables}
    />,
  );
}

describe('SingleDataTable rights', () => {
  beforeEach(() => {
    held.names = new Set();
    getDataRows.mockReset();
    getTableColumns.mockReset();
    getTableColumns.mockResolvedValue({
      columns: [{ fieldKey: 'record_id', displayName: 'Record ID', isFile: false }],
    });
    getDataRows.mockResolvedValue({
      rows: [{ record_id: 1, public_id: '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b00' }],
      optionLabelMaps: {},
      pagination: { page: 1, page_size: 25, total: 1 },
    });
  });

  it('a view grant draws no write control', async () => {
    held.names = new Set([
      PERMISSIONS.ADMIN_DATA_READ,
      PERMISSIONS.ADMIN_DATA_UPDATE_TABLES,
      PERMISSIONS.ADMIN_DATA_UPDATE_COLUMNS,
      PERMISSIONS.ADMIN_DATA_DELETE_COLUMNS,
    ]);
    renderTable(2, true);
    await waitFor(() => expect(getDataRows).toHaveBeenCalled());

    expect(screen.queryByRole('button', { name: 'Edit table' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Erase table content' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete this entire table' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export table' })).toBeInTheDocument();
  });

  it('every bit and every right draws them', async () => {
    held.names = new Set([
      PERMISSIONS.ADMIN_DATA_READ,
      PERMISSIONS.ADMIN_DATA_UPDATE_TABLES,
      PERMISSIONS.ADMIN_DATA_UPDATE_COLUMNS,
      PERMISSIONS.ADMIN_DATA_DELETE_COLUMNS,
    ]);
    renderTable(15, true);
    await waitFor(() => expect(getDataRows).toHaveBeenCalled());

    expect(screen.getByRole('button', { name: 'Edit table' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Erase table content' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete this entire table' })).toBeInTheDocument();
  });

  it('the bits without the rights draw nothing', async () => {
    held.names = new Set([PERMISSIONS.ADMIN_DATA_READ]);
    renderTable(15, false);
    await waitFor(() => expect(getDataRows).toHaveBeenCalled());

    expect(screen.queryByRole('button', { name: 'Edit table' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Erase table content' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete this entire table' })).not.toBeInTheDocument();
  });
});
