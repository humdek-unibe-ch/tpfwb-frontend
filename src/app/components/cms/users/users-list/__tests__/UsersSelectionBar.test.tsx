/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { UsersSelectionBar } from '../UsersSelectionBar';

const ALL = { canUpdate: true, canDelete: true, canBlock: true, canImpersonate: true };

function setup(over: Partial<Parameters<typeof UsersSelectionBar>[0]> = {}) {
  const actions = {
    onClear: vi.fn(),
    onAddToGroup: vi.fn(),
    onRemoveFromGroup: vi.fn(),
    onSendActivation: vi.fn(),
    onDelete: vi.fn(),
  };
  renderWithProviders(<UsersSelectionBar count={2} rights={ALL} {...actions} {...over} />);
  return actions;
}

describe('UsersSelectionBar', () => {
  it('says how many people the actions apply to', () => {
    setup();
    expect(screen.getByText('2 users selected')).toBeInTheDocument();
  });

  it('says "user" for one person', () => {
    setup({ count: 1 });
    expect(screen.getByText('1 user selected')).toBeInTheDocument();
  });

  it('calls the action of each button', async () => {
    const user = userEvent.setup();
    const actions = setup();
    for (const name of ['Clear selection', 'Add to group', 'Remove from group', 'Send activation', 'Delete']) {
      await user.click(screen.getByRole('button', { name }));
    }
    for (const action of Object.values(actions)) expect(action).toHaveBeenCalledOnce();
  });

  it('draws only Delete without the right to update', () => {
    setup({ rights: { ...ALL, canUpdate: false } });
    expect(screen.queryByRole('button', { name: 'Add to group' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove from group' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send activation' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled();
  });

  it('draws no Delete without the right to delete', () => {
    setup({ rights: { ...ALL, canDelete: false } });
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add to group' })).toBeEnabled();
  });

  it('starts no second action while one runs', () => {
    setup({ isBusy: true });
    for (const name of ['Add to group', 'Remove from group', 'Send activation', 'Delete']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
  });
});
