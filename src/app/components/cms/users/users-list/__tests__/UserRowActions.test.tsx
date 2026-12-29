/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IUserBasic } from '../../../../../../types/responses/admin/users.types';
import { UserRowActions } from '../UserRowActions';
import type { IUserListRights, IUserRowHandlers } from '../userLabels';

function person(over: Partial<IUserBasic> = {}): IUserBasic {
  return {
    id: 1,
    email: 'ada@example.org',
    name: 'Ada Lovelace',
    user_name: 'ada',
    last_login: null,
    status: 'active',
    blocked: false,
    is_system: false,
    receives_notifications: true,
    receives_emails: true,
    code: null,
    validation_code: null,
    groups: '',
    roles: '',
    user_activity: 0,
    user_type_code: 'user',
    user_type: 'User',
    public_id: 'pub-ada',
    ...over,
  };
}

const rights: IUserListRights = {
  canUpdate: true,
  canDelete: true,
  canBlock: true,
  canImpersonate: true,
};

const handlers: IUserRowHandlers = {
  onView: vi.fn(),
  onEdit: vi.fn(),
  onHistory: vi.fn(),
  onMembershipHistory: vi.fn(),
  onSendActivation: vi.fn(),
  onImpersonate: vi.fn(),
  onToggleBlock: vi.fn(),
  onClean: vi.fn(),
  onDelete: vi.fn(),
};

async function openDots(user: IUserBasic, overRights: Partial<IUserListRights> = {}, ownPublicId: string | null = null) {
  const userEventApi = userEvent.setup();
  renderWithProviders(
    <UserRowActions
      user={user}
      rights={{ ...rights, ...overRights }}
      handlers={handlers}
      ownPublicId={ownPublicId}
    />,
  );
  await userEventApi.click(screen.getByRole('button', { name: `More actions for ${user.name}` }));
}

describe('UserRowActions', () => {
  it('lists the entries of a normal person in order', async () => {
    await openDots(person());
    const items = screen.getAllByRole('menuitem').map((item) => item.textContent);
    expect(items).toEqual([
      'History',
      'Membership history',
      'Send activation mail',
      'Impersonate user',
      'Block user',
      'Clean user data',
      'Delete user',
    ]);
  });

  it('disables impersonate for a blocked person with the reason', async () => {
    await openDots(person({ blocked: true, name: 'Farid Haddad' }));
    expect(screen.getByRole('menuitem', { name: /Impersonate user/ })).toHaveAttribute('data-disabled', 'true');
    expect(screen.getByText('Blocked people cannot be impersonated')).toBeInTheDocument();
  });

  it('disables impersonate for oneself with the reason', async () => {
    await openDots(person(), {}, 'pub-ada');
    expect(screen.getByText('This is you')).toBeInTheDocument();
  });

  it('disables impersonate, clean and delete for a built-in account', async () => {
    await openDots(person({ is_system: true, name: 'Built In' }));
    expect(screen.getAllByText('Built-in account')).toHaveLength(3);
  });

  it('without rights a row has View, Timeline and dots with two entries', async () => {
    const userEventApi = userEvent.setup();
    renderWithProviders(
      <UserRowActions
        user={person()}
        rights={{ canUpdate: false, canDelete: false, canBlock: false, canImpersonate: false }}
        handlers={handlers}
        ownPublicId={null}
      />,
    );
    expect(screen.getByRole('button', { name: 'View Ada Lovelace' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Timeline of Ada Lovelace' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Ada Lovelace' })).not.toBeInTheDocument();
    await userEventApi.click(screen.getByRole('button', { name: 'More actions for Ada Lovelace' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'History',
      'Membership history',
    ]);
  });
});
