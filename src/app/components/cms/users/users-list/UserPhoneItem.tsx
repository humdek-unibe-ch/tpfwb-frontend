/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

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
    <Group align="flex-start" wrap="nowrap" gap="sm" py="xs">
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
            return <BadgeList key={id} items={splitNames(user.groups ?? '')} label="Groups" />;
          }
          if (id === 'roles') {
            return <BadgeList key={id} items={splitNames(user.roles ?? '')} label="Roles" />;
          }
          return (
            <Text key={id} size="xs" c="dimmed">
              {String(cell.getValue() ?? '—')}
            </Text>
          );
        })}
      </Stack>
      <UserRowActions user={user} rights={rights} handlers={handlers} ownPublicId={ownPublicId} compact />
    </Group>
  );
}
