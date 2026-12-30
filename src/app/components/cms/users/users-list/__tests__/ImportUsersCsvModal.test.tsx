/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { ImportUsersCsvModal } from '../ImportUsersCsvModal';
import type { IUsersImportResult } from '../../../../../../types/responses/admin/users.types';

const FAILED: IUsersImportResult = {
  imported: 17,
  skipped: 1,
  errors: [
    { row: 5, message: 'Invalid email address' },
    { row: 9, message: 'Email already in use' },
  ],
};

const CLEAN: IUsersImportResult = {
  imported: 3,
  skipped: 0,
  errors: [],
};

describe('ImportUsersCsvModal', () => {
  it('shows both failed rows with number and reason, and the counts', () => {
    renderWithProviders(
      <ImportUsersCsvModal
        opened
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        isLoading={false}
        result={FAILED}
      />,
    );

    expect(screen.getByText('17 imported · 1 already there · 2 failed')).toBeInTheDocument();
    expect(screen.getByText('Row 5: Invalid email address')).toBeInTheDocument();
    expect(screen.getByText('Row 9: Email already in use')).toBeInTheDocument();
    expect(screen.getByLabelText('Corrected CSV file')).toBeInTheDocument();
  });

  it('shows no failed-row list when the result has no errors', () => {
    renderWithProviders(
      <ImportUsersCsvModal
        opened
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        isLoading={false}
        result={CLEAN}
      />,
    );

    expect(screen.queryByText(/imported ·/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Row /)).not.toBeInTheDocument();
    expect(screen.getByLabelText('CSV file')).toBeInTheDocument();
  });

  it('imports the chosen corrected file', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const file = new File(['email\nfixed@example.org'], 'fixed.csv', { type: 'text/csv' });

    renderWithProviders(
      <ImportUsersCsvModal
        opened
        onClose={vi.fn()}
        onConfirm={onConfirm}
        isLoading={false}
        result={FAILED}
      />,
    );

    const input = document.querySelector('input[type="file"]');
    expect(input).toBeInstanceOf(HTMLInputElement);
    await user.upload(input as HTMLInputElement, file);
    await user.click(screen.getByRole('button', { name: 'Import' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith(file);
  });

  it('closes with Close', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderWithProviders(
      <ImportUsersCsvModal opened onClose={onClose} onConfirm={vi.fn()} isLoading={false} />,
    );

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
