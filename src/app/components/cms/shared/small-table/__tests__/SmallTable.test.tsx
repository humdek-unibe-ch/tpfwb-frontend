/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { SmallTable, type ISmallTableColumn } from '../SmallTable';

const columns: ISmallTableColumn[] = [
  { key: 'mood', label: 'Mood today', isNumber: true },
  { key: 'note', label: 'Note' },
];

describe('SmallTable', () => {
  it('has its name, the column names, one row per entry and nothing to click', () => {
    renderWithProviders(
      <SmallTable
        label="First records"
        columns={columns}
        rows={[
          { key: 'r1', cells: { mood: 4, note: 'Slept well after the walk' } },
          { key: 'r2', cells: { mood: 3, note: 'Long day at work, tired' } },
        ]}
      />,
    );
    const rows = within(screen.getByRole('table', { name: 'First records' })).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Mood today', 'Note']);
    expect(within(rows[2]).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['3', 'Long day at work, tired']);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows only the column names without an entry', () => {
    renderWithProviders(<SmallTable label="First records" columns={columns} rows={[]} />);
    expect(screen.getAllByRole('row')).toHaveLength(1);
    expect(screen.queryByRole('cell')).not.toBeInTheDocument();
  });

  it('leaves the cell of a missing value empty', () => {
    renderWithProviders(<SmallTable label="First records" columns={columns} rows={[{ key: 'r7', cells: { mood: 4 } }]} />);
    const cells = screen.getAllByRole('cell');
    expect(cells).toHaveLength(2);
    expect(cells[1]).toBeEmptyDOMElement();
  });
});
