/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Badge, Button, Group } from '@mantine/core';
import { useState } from 'react';
import { IconEdit, IconTimeline, IconUser } from '@tabler/icons-react';
import Link from 'next/link';
import { ItemView } from '../../shared/item-view';
import { AdminDateTime } from '../../shared/admin-date-time';
import { UserStatusBadge } from '../../shared/user-status';
import { formatAdminDateTime } from '../../../../../utils/date-time.utils';
import type { IUserBasic, IUserDetails } from '../../../../../types/responses/admin/users.types';
import { displayNameOf } from './userLabels';

function yesNo(value: boolean | undefined): string {
  return value ? 'Yes' : 'No';
}

export function UserView({
  user,
  details,
  isLoading,
  error,
  languageName,
  canUpdate,
  onEdit,
  onClose,
  returnFocusTo,
}: {
  user: IUserBasic;
  details: IUserDetails | undefined;
  isLoading?: boolean;
  error?: string;
  languageName: string;
  canUpdate: boolean;
  onEdit: () => void;
  onClose: () => void;
  returnFocusTo?: HTMLElement | null;
}) {
  const code = details?.code ?? user.code;
  const lastLogin = user.last_login
    ? `Last login ${formatAdminDateTime(user.last_login, { zoneless: 'utc' }) ?? user.last_login}`
    : 'Last login never';
  const facts = [
    ...(code && code !== '-' ? [`Code ${code}`] : []),
    lastLogin,
    ...(user.is_test ? ['Test participant'] : []),
  ];
  const groups = (details?.groups ?? []).map((group) => group.name);
  const roles = (details?.roles ?? []).map((role) => role.name);
  const [allGroups, setAllGroups] = useState(false);
  const shownGroups = allGroups ? groups : groups.slice(0, 5);

  return (
    <ItemView
      kind="User"
      icon={<IconUser size={32} />}
      name={displayNameOf(user)}
      state={<UserStatusBadge status={user.status} blocked={user.blocked} />}
      facts={facts}
      actions={
        <>
          {canUpdate && (
            <Button variant="default" leftSection={<IconEdit size={16} />} onClick={onEdit}>
              Edit
            </Button>
          )}
          <Button
            component={Link}
            href={`/admin/users/${user.id}/timeline`}
            variant="default"
            leftSection={<IconTimeline size={16} />}
          >
            Open timeline
          </Button>
        </>
      }
      sections={[
        {
          title: 'Account',
          fields: [
            { label: 'Email', value: user.email, wide: true },
            { label: 'Username', value: user.user_name || '—' },
            { label: 'Language', value: languageName },
          ],
        },
        {
          title: 'Activity',
          fields: [
            {
              label: 'Registered',
              value: <AdminDateTime value={details?.created_at ?? user.created_at} zoneless="utc" />,
            },
            {
              label: 'Activated',
              value: user.activated_at ? (
                <AdminDateTime value={user.activated_at} zoneless="utc" />
              ) : (
                '—'
              ),
            },
          ],
        },
        {
          title: 'Groups and roles',
          fields: [
            {
              label: 'Groups',
              wide: true,
              value:
                groups.length === 0 ? (
                  '—'
                ) : (
                  <Group gap={6}>
                    {shownGroups.map((name) => (
                      <Badge key={name} variant="light" color="gray">
                        {name}
                      </Badge>
                    ))}
                    {groups.length > 5 && !allGroups && (
                      <Button variant="subtle" size="compact-sm" onClick={() => setAllGroups(true)}>
                        {`Show all ${groups.length}`}
                      </Button>
                    )}
                  </Group>
                ),
            },
            { label: 'Roles', value: roles.length ? roles.join(', ') : 'none', wide: true },
          ],
        },
        {
          title: 'Communication',
          fields: [
            {
              label: 'Receives notifications',
              value: yesNo(details?.receives_notifications ?? user.receives_notifications),
            },
            { label: 'Receives emails', value: yesNo(details?.receives_emails ?? user.receives_emails) },
          ],
        },
      ]}
      isLoading={isLoading}
      error={error}
      onClose={onClose}
      returnFocusTo={returnFocusTo}
    />
  );
}
