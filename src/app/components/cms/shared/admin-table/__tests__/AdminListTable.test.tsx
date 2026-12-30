/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { useAdminTable, type AdminColumnDef } from '../adminTable';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { AdminListTable } from '../AdminListTable';
import { SortHeader } from '../SortHeader';

interface IRow { id: string; name: string; email: string }

const columns: AdminColumnDef<IRow>[] = [
  { id: 'select', header: '', cell: () => 'tick', enableSorting: false },
  { id: 'actions', header: 'Actions', meta: { icons: 2 }, cell: () => 'icons', enableSorting: false },
  { accessorKey: 'name', header: ({ column }) => <SortHeader label="Name" column={column} />, meta: { label: 'Name', pinned: true } },
  { accessorKey: 'email', header: 'Email', meta: { label: 'Email' } },
];

function Harness({
  rows = [{ id: '1', name: 'Lena', email: 'lena@example.org' }],
  selectionBar,
  errorState,
  isEmpty = false,
  isFirstLoad = false,
  sorting = false,
}: {
  rows?: IRow[];
  selectionBar?: string;
  errorState?: string;
  isEmpty?: boolean;
  isFirstLoad?: boolean;
  sorting?: boolean;
}) {
  const table = useAdminTable({
    data: rows,
    columns,
    ...(sorting ? { state: { sorting: [{ id: 'name', desc: false }] } } : {}),
  });
  return (
    <AdminListTable
      table={table}
      itemLabel="rows"
      isFirstLoad={isFirstLoad}
      isEmpty={isEmpty}
      emptyState="No rows"
      errorState={errorState}
      pagination={{ page: 1, pageSize: 20, totalPages: 3, totalCount: 45, onPageChange: () => {} }}
      search={<input type="search" aria-label="Search" />}
      selectionBar={selectionBar}
      renderPhoneItem={(row) => <span>{row.original.name}</span>}
    />
  );
}

function stubPhone(matches: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
    matches: matches && query.includes('47.99em'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

describe('AdminListTable', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows grey rows while the first rows load', () => {
    renderWithProviders(<Harness isFirstLoad rows={[]} isEmpty />);
    expect(screen.getAllByTestId('admin-table-skeleton-row')).toHaveLength(20);
    expect(screen.queryByText('No rows')).not.toBeInTheDocument();
  });

  it('testOrderAndBars', () => {
    renderWithProviders(<Harness />);
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['', 'Actions', 'Name', 'Email']);
    expect(screen.getAllByText(/of/, { selector: 'p' }).map((p) => p.textContent)).toEqual(['Showing 1–20 of 45 rows']);
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
  });

  it('testSelectionBarTakesThePlaceOfTheSearch', () => {
    renderWithProviders(<Harness selectionBar="2 selected" />);
    expect(screen.getByText('2 selected')).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Columns' })).not.toBeInTheDocument();
    expect(screen.getByTestId('admin-list-bar').className).toMatch(/bar/);
  });

  it('testOneTableForAScreenReader', () => {
    renderWithProviders(<Harness sorting />);
    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending');
  });

  it('testPhoneShowsAList', () => {
    stubPhone(true);
    renderWithProviders(
      <Harness
        rows={[
          { id: '1', name: 'Lena', email: 'lena@example.org' },
          { id: '2', name: 'Ben', email: 'ben@example.org' },
          { id: '3', name: 'Ada', email: 'ada@example.org' },
        ]}
      />,
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('testErrorWinsOverEmpty', () => {
    renderWithProviders(<Harness errorState="Could not load" isEmpty />);
    expect(screen.getByText('Could not load')).toBeInTheDocument();
    expect(screen.queryByText('No rows')).not.toBeInTheDocument();
  });
});
