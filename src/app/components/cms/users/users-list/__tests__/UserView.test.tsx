/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IUserBasic, IUserDetails } from '../../../../../../types/responses/admin/users.types';
import { UserView } from '../UserView';

const lena: IUserBasic = {
  id: 95,
  email: 'lena.brunner@example.org',
  name: 'Lena Brunner',
  user_name: 'lena.b',
  last_login: '2026-12-28T07:58:00Z',
  created_at: '2026-11-02T09:15:00Z',
  activated_at: '2026-11-02T09:41:00Z',
  status: 'active',
  blocked: false,
  is_system: false,
  receives_notifications: true,
  receives_emails: true,
  code: 'LB-0095',
  validation_code: null,
  groups: 'Intervention group, Diary pilot',
  roles: '',
  user_activity: 0,
  user_type_code: 'user',
  user_type: 'User',
};

const details: IUserDetails = {
  id: 95,
  email: lena.email,
  name: lena.name,
  user_name: lena.user_name,
  code: 'LB-0095',
  validation_code: null,
  id_languages: 2,
  id_userTypes: 1,
  blocked: false,
  is_system: false,
  receives_notifications: true,
  receives_emails: true,
  status: 'active',
  groups: [
    { id: 1, name: 'Intervention group', description: null },
    { id: 2, name: 'Diary pilot', description: null },
  ],
  roles: [],
  created_at: '2026-11-02T09:15:00Z',
  updated_at: '2026-11-02T09:41:00Z',
};

describe('UserView', () => {
  it('shows the labels and values of the approved view', () => {
    renderWithProviders(
      <UserView
        user={lena}
        details={details}
        languageName="English"
        canUpdate
        onEdit={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Lena Brunner' })).toBeInTheDocument();
    expect(screen.getByText('Email')).toBeInTheDocument();
    expect(screen.getByText('lena.brunner@example.org')).toBeInTheDocument();
    expect(screen.getByText('Username')).toBeInTheDocument();
    expect(screen.getByText('lena.b')).toBeInTheDocument();
    expect(screen.getByText('Language')).toBeInTheDocument();
    expect(screen.getByText('English')).toBeInTheDocument();
    expect(screen.getByText('Registered')).toBeInTheDocument();
    expect(screen.getByText('Activated')).toBeInTheDocument();
    expect(screen.getByText('Intervention group')).toBeInTheDocument();
    expect(screen.getByText('Diary pilot')).toBeInTheDocument();
    expect(screen.getByText('Roles')).toBeInTheDocument();
    expect(screen.getByText('none')).toBeInTheDocument();
    expect(screen.getByText('Receives notifications')).toBeInTheDocument();
    expect(screen.getByText('Receives emails')).toBeInTheDocument();
    expect(screen.getAllByText('Yes')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('says Last login never when the person never signed in', () => {
    renderWithProviders(
      <UserView
        user={{ ...lena, last_login: null }}
        details={details}
        languageName="English"
        canUpdate
        onEdit={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText(/Last login never/)).toBeInTheDocument();
  });

  it('draws no Edit without the right', () => {
    renderWithProviders(
      <UserView
        user={lena}
        details={details}
        languageName="English"
        canUpdate={false}
        onEdit={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open timeline' })).toBeInTheDocument();
  });
});
