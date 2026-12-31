/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { FirstRecords, type IFirstRecordsProps } from '../FirstRecords';
import { button } from './drive';

const rowsOf = (count: number) => Array.from({ length: count }, (_, index) => ({ key: `r${index}`, cells: { mood: String(index + 1) } }));

function setUp(props: Partial<IFirstRecordsProps> = {}) {
  const onSample = vi.fn();
  const records = (own: Partial<IFirstRecordsProps> = {}) => (
    <FirstRecords
      state="ready" columns={[{ key: 'mood', label: 'Mood today', isNumber: true }]} rows={[]}
      warnings={[]} errors={[]} samples={[]} onSample={onSample} {...props} {...own}
    />
  );
  const { rerender } = renderWithProviders(records());
  return { onSample, change: (own: Partial<IFirstRecordsProps>) => rerender(records(own)) };
}
/** Without the row of the column names. */
const drawnRows = () => screen.queryAllByRole('row').length - 1;

describe('FirstRecords', () => {
  it('says why there are none: no form chosen, no right', () => {
    const { change } = setUp({ state: 'no-table', rows: rowsOf(2) });
    expect(screen.getByText('Choose a form to see its first records here.')).toBeInTheDocument();
    change({ state: 'no-right' });
    expect(screen.getByText('You may not read collected data, so no records are shown.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows five of twelve, then all, then five again', async () => {
    setUp({ rows: rowsOf(12) });
    expect(screen.getByRole('heading', { name: 'First 5 records the page would load' })).toBeInTheDocument();
    expect(drawnRows()).toBe(5);
    await userEvent.click(button('Show all 12'));
    expect(drawnRows()).toBe(12);
    await userEvent.click(button('Show the first 5'));
    expect(drawnRows()).toBe(5);
  });

  it('names a single record so', () => {
    setUp({ rows: rowsOf(1) });
    expect(screen.getByRole('table', { name: 'The record the page would load' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('keeps the old rows while it prepares, and says when none matches', () => {
    const { change } = setUp({ state: 'preparing', rows: rowsOf(3) });
    expect(screen.getByRole('status')).toHaveTextContent('Preparing …');
    expect(drawnRows()).toBe(3);
    change({ rows: [] });
    expect(screen.queryByText('No record matches.')).not.toBeInTheDocument();
    change({ state: 'ready', rows: [] });
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.getByText('No record matches.')).toBeInTheDocument();
  });

  it('takes a sample value and says that it is not saved', async () => {
    const { onSample } = setUp({ samples: [{ name: 'day', label: 'Day of the address', value: '' }] });
    const field = screen.getByRole('textbox', { name: 'Sample value for Day of the address' });
    expect(field).toHaveAccessibleDescription('Only for this list. It is not saved.');
    await userEvent.type(field, '2');
    expect(onSample).toHaveBeenCalledWith('day', '2');
  });

  it('shows warnings and errors; an error is not called an empty result', () => {
    setUp({ warnings: ['Only 25 records are read.'], errors: ['The records could not be read.'] });
    expect(screen.getByText('Only 25 records are read.')).toBeInTheDocument();
    expect(screen.getByText('The records could not be read.')).toBeInTheDocument();
    expect(screen.queryByText('No record matches.')).not.toBeInTheDocument();
  });
});
