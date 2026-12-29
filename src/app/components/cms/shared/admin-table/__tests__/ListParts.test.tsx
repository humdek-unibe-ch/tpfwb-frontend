/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { BadgeList } from '../BadgeList';
import { ListSearch } from '../ListSearch';
import { SelectionBar } from '../SelectionBar';

describe('list parts', () => {
  it('searches on Enter', async () => {
    const onSearch = vi.fn();
    renderWithProviders(<ListSearch value="" onSearch={onSearch} label="Search users" placeholder="Search" />);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search users' }), 'lena{Enter}');
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith('lena');
  });

  it('clears the search with the cross', async () => {
    const onSearch = vi.fn();
    renderWithProviders(<ListSearch value="lena" onSearch={onSearch} label="Search users" placeholder="Search" />);
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith('');
  });

  it('clears the selection', async () => {
    const onClear = vi.fn();
    renderWithProviders(
      <SelectionBar count={2} itemLabel={['user', 'users']} onClear={onClear}>
        <span>Add to group</span>
      </SelectionBar>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('shows the first of three badges and +2', () => {
    renderWithProviders(<BadgeList items={['Alpha', 'Beta', 'Gamma']} label="Groups" />);
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.getByText('+2')).toBeInTheDocument();
    expect(screen.queryByText('Beta')).not.toBeInTheDocument();
  });

  it('shows a dash when there is no badge', () => {
    renderWithProviders(<BadgeList items={[]} label="Groups" />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
