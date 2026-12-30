/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { flexRender } from '@tanstack/react-table';
import { Checkbox, Group, Stack, Text } from '@mantine/core';
import type { AdminRow } from '../../shared/admin-table/adminTable';
import { AdminDateTime } from '../../shared/admin-date-time';
import { BadgeList } from '../../shared/admin-table';
import { UserStatusBadge } from '../../shared/user-status';
import type { IUserBasic } from '../../../../../types/responses/admin/users.types';
import { UserIdentity } from './UserIdentity';
import { UserRowActions } from './UserRowActions';
import { splitNames, type IUserListRights, type IUserRowHandlers } from './userLabels';

export function UserPhoneItem({
  row,
  rights,
  handlers,
  ownPublicId,
  selected,
  onToggle,
  selecting,
}: {
  row: AdminRow<IUserBasic>;
  rights: IUserListRights;
  handlers: IUserRowHandlers;
  ownPublicId: string | null;
  selected: boolean;
  onToggle: (checked: boolean) => void;
  selecting: boolean;
}) {
  const user = row.original;
  const extra = row.getVisibleCells().filter((cell) => {
    const id = cell.column.id;
    return !['select', 'actions', 'email', 'status'].includes(id);
  });
  return (
    <Group align="flex-start" wrap="nowrap" gap="sm" p="sm">
      {selecting && (rights.canUpdate || rights.canDelete) && (
        <Checkbox
          aria-label={`Select ${user.email}`}
          checked={selected}
          onChange={(event) => onToggle(event.currentTarget.checked)}
        />
      )}
      <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
        <UserIdentity user={user} />
        <UserStatusBadge status={user.status} blocked={user.blocked} />
        {extra.map((cell) => {
          const id = cell.column.id;
          if (id === 'last_login') {
            return (
              <Text key={id} size="xs" c="dimmed">
                Last login{' '}
                {user.last_login ? <AdminDateTime value={user.last_login} zoneless="utc" size="xs" /> : 'Never'}
              </Text>
            );
          }
          if (id === 'groups') {
            return user.groups ? <BadgeList key={id} items={splitNames(user.groups)} label="Groups" /> : null;
          }
          if (id === 'roles') {
            return user.roles ? <BadgeList key={id} items={splitNames(user.roles)} label="Roles" /> : null;
          }
          return (
            <Group key={id} gap={4}>
              <Text size="xs" c="dimmed">
                {cell.column.columnDef.meta?.label}
              </Text>
              {flexRender(cell.column.columnDef.cell, cell.getContext())}
            </Group>
          );
        })}
      </Stack>
      <UserRowActions user={user} rights={rights} handlers={handlers} ownPublicId={ownPublicId} compact />
    </Group>
  );
}
