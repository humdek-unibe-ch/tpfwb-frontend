/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IUserBasic } from '../../../../../../types/responses/admin/users.types';

const api = vi.hoisted(() => ({
  getUsers: vi.fn(),
  getUsersStats: vi.fn(),
  toggleUserBlock: vi.fn(),
  cleanUserData: vi.fn(),
  importUsersCsv: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../../../../../../api/admin/user.api', () => ({ AdminUserApi: api }));
vi.mock('../../../../../../hooks/useAuth', () => ({ useAuth: () => ({ isLoading: false }) }));
vi.mock('../../../../../../hooks/usePermissionChecks', () => ({
  useCanReadUsers: () => true,
  useCanCreateUsers: () => true,
  useCanUpdateUsers: () => true,
  useCanDeleteUsers: () => true,
  useCanBlockUsers: () => true,
  useCanImpersonateUsers: () => true,
}));
vi.mock('../../../../../../hooks/useGroups', () => ({ useAllGroups: () => ({ data: { groups: [] } }) }));
vi.mock('../../../../../../hooks/useRoles', () => ({ useAllRoles: () => ({ data: { roles: [] } }) }));
vi.mock('../../../../../../hooks/useLanguages', () => ({
  usePublicLanguages: () => ({ languages: [], defaultLanguage: undefined, isLoading: false }),
}));
vi.mock('../../../../../../hooks/useUserData', () => ({ useAuthUser: () => ({ user: null, permissionChecker: null }) }));

import { UsersPage } from '../UsersPage';

const BEN = {
  id: 5,
  email: 'ben.fischer@example.org',
  name: 'Ben Fischer',
  status: 'active',
  blocked: false,
  is_system: false,
  groups: '',
  roles: '',
} as IUserBasic;

function open(user: IUserBasic = BEN) {
  api.getUsers.mockResolvedValue({
    users: [user],
    pagination: { page: 1, pageSize: 20, totalCount: 1, totalPages: 1, hasNext: false, hasPrevious: false },
    hidden_test_users: 0,
  });
  renderWithProviders(
    <NuqsTestingAdapter hasMemory>
      <UsersPage />
    </NuqsTestingAdapter>,
  );
}

const rowMenu = async (entry: string) => {
  await userEvent.click(await screen.findByRole('button', { name: 'More actions for Ben Fischer' }));
  await userEvent.click(await screen.findByRole('menuitem', { name: entry }));
};

describe('UsersPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    Object.values(api).forEach((mock) => mock.mockReset());
    api.getUsersStats.mockResolvedValue({ total: 1, active: 1, invited: 0, imported: 0, blocked: 0 });
  });

  it('erases the data of a person in four steps (J7)', async () => {
    api.cleanUserData.mockResolvedValue({ cleaned: true, removed: {} });
    open();
    await rowMenu('Clean user data'); // steps 1 and 2
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByRole('textbox'), BEN.email); // step 3
    await userEvent.click(within(dialog).getByRole('button', { name: 'Clean user data' })); // step 4
    await waitFor(() => expect(api.cleanUserData).toHaveBeenCalledWith(5));
  });

  it('asks before it blocks somebody, and Cancel changes nothing', async () => {
    api.toggleUserBlock.mockResolvedValue({ ...BEN, blocked: true });
    open();
    await rowMenu('Block user');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Block Ben Fischer?')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(api.toggleUserBlock).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await rowMenu('Block user');
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Block user' }));
    await waitFor(() => expect(api.toggleUserBlock).toHaveBeenCalledWith(5, { blocked: true }));
  });

  it('unblocks at once', async () => {
    api.toggleUserBlock.mockResolvedValue(BEN);
    open({ ...BEN, blocked: true });
    await rowMenu('Unblock user');
    await waitFor(() => expect(api.toggleUserBlock).toHaveBeenCalledWith(5, { blocked: false }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the import open while rows failed, and closes it when all worked', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Import CSV' }));
    const dialog = await screen.findByRole('dialog');
    const importFile = async () => {
      const file = new File(['email\n'], 'people.csv', { type: 'text/csv' });
      fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [file] } });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Import' }));
    };

    api.importUsersCsv.mockResolvedValueOnce({ imported: 1, skipped: 0, errors: [{ row: 3, message: 'Invalid email address' }] });
    await importFile();
    expect(await within(dialog).findByText('Row 3: Invalid email address')).toBeInTheDocument();

    api.importUsersCsv.mockResolvedValueOnce({ imported: 1, skipped: 1, errors: [] });
    await importFile();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
