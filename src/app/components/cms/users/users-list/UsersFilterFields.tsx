/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Select } from '@mantine/core';
import { UserStatusFilterSelect } from '../../shared/user-status';
import type { TTestUsersFilter, TUserStatusFilter } from '../../../../../types/responses/admin/users.types';

export interface IUsersFilterValue {
  status?: Exclude<TUserStatusFilter, 'all'>;
  id_groups?: number;
  id_roles?: number;
  test_users: TTestUsersFilter;
  pageSize: 10 | 20 | 50 | 100;
}

export function UsersFilterFields({
  value,
  onChange,
  groups,
  roles,
}: {
  value: IUsersFilterValue;
  onChange: (next: IUsersFilterValue) => void;
  groups: { id: number; name: string }[];
  roles: { id: number; name: string }[];
}) {
  return (
    <>
      <UserStatusFilterSelect
        value={value.status}
        onChange={(status) => onChange({ ...value, status })}
      />
      <Select
        label="Group"
        placeholder="All"
        value={value.id_groups?.toString() ?? null}
        onChange={(next) => onChange({ ...value, id_groups: next ? Number(next) : undefined })}
        data={groups.map((group) => ({ value: group.id.toString(), label: group.name }))}
        searchable
        clearable
        w={160}
      />
      <Select
        label="Role"
        placeholder="All"
        value={value.id_roles?.toString() ?? null}
        onChange={(next) => onChange({ ...value, id_roles: next ? Number(next) : undefined })}
        data={roles.map((role) => ({ value: role.id.toString(), label: role.name }))}
        searchable
        clearable
        w={160}
      />
      <Select
        label="Test users"
        value={value.test_users}
        onChange={(next) => onChange({ ...value, test_users: (next as TTestUsersFilter) ?? 'hide' })}
        data={[
          { value: 'hide', label: 'Hidden' },
          { value: 'show', label: 'Shown' },
          { value: 'only', label: 'Only test users' },
        ]}
        allowDeselect={false}
        w={160}
      />
      <Select
        label="Rows per page"
        value={String(value.pageSize)}
        onChange={(next) => onChange({ ...value, pageSize: (Number(next) || 20) as IUsersFilterValue['pageSize'] })}
        data={[
          { value: '10', label: '10' },
          { value: '20', label: '20' },
          { value: '50', label: '50' },
          { value: '100', label: '100' },
        ]}
        withCheckIcon={false}
        allowDeselect={false}
        w={110}
      />
    </>
  );
}
