/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { BlockUserModal } from '../BlockUserModal';

const BEN = { name: 'Ben Fischer', email: 'ben.fischer@example.org' };

describe('BlockUserModal', () => {
  it('shows the name in the title and the exact text; Cancel does not confirm', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onConfirm = vi.fn();

    renderWithProviders(
      <BlockUserModal user={BEN} onClose={onClose} onConfirm={onConfirm} isLoading={false} />,
    );

    expect(screen.getByText('Block Ben Fischer?')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Ben Fischer (ben.fischer@example.org) is signed out on every device and can no longer sign in. The data is kept. You can unblock at any time.',
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('calls onConfirm when Block user is clicked', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onConfirm = vi.fn();

    renderWithProviders(
      <BlockUserModal user={BEN} onClose={onClose} onConfirm={onConfirm} isLoading={false} />,
    );

    await user.click(screen.getByRole('button', { name: 'Block user' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
