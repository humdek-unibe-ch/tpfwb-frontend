/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Badge, Text } from '@mantine/core';
import type { AdminColumnDef } from '../../shared/admin-table/adminTable';
import { BadgeList, SortHeader } from '../../shared/admin-table';
import { AdminDateTime } from '../../shared/admin-date-time';
import { UserStatusBadge } from '../../shared/user-status';
import type { IUserBasic } from '../../../../../types/responses/admin/users.types';
import { UserIdentity } from './UserIdentity';
import { ActionsCell, SelectAllBox, SelectBox } from './UserCells';
import { splitNames } from './userLabels';

export const USERS_HIDDEN_AT_FIRST = [
  'id',
  'name',
  'user_name',
  'code',
  'user_type',
  'created_at',
  'activated_at',
  'user_activity',
];

/** Keep the result (`useMemo`): new definitions draw every cell anew. */
export function userColumns(canSelect: boolean): AdminColumnDef<IUserBasic>[] {
  return [
    ...(canSelect
      ? [
          {
            id: 'select',
            meta: { width: 44 },
            header: () => <SelectAllBox />,
            cell: ({ row }) => <SelectBox user={row.original} />,
            enableSorting: false,
          } satisfies AdminColumnDef<IUserBasic>,
        ]
      : []),
    {
      id: 'actions',
      meta: { icons: 4, label: 'Actions' },
      header: () => <span>Actions</span>,
      cell: ({ row }) => <ActionsCell user={row.original} />,
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: 'id',
      meta: { label: 'ID', pinned: true, width: 70 },
      header: ({ column }) => <SortHeader label="ID" column={column} />,
      cell: ({ row }) => (
        <Text size="sm" c="dimmed">
          {row.original.id}
        </Text>
      ),
      enableSorting: true,
    },
    {
      accessorKey: 'email',
      meta: { label: 'User', pinned: true, minWidth: 270 },
      enableHiding: false,
      header: ({ column }) => <SortHeader label="User" column={column} />,
      cell: ({ row }) => <UserIdentity user={row.original} />,
      enableSorting: true,
    },
    {
      accessorKey: 'status',
      meta: { label: 'Status', width: 100 },
      header: ({ column }) => <SortHeader label="Status" column={column} />,
      cell: ({ row }) => <UserStatusBadge status={row.original.status} blocked={row.original.blocked} />,
      enableSorting: true,
    },
    {
      accessorKey: 'last_login',
      meta: { label: 'Last login', width: 150 },
      header: ({ column }) => <SortHeader label="Last login" column={column} />,
      cell: ({ row }) =>
        row.original.last_login ? (
          <AdminDateTime value={row.original.last_login} zoneless="utc" size="xs" c="dimmed" />
        ) : (
          <Text size="xs" c="dimmed">
            Never
          </Text>
        ),
      enableSorting: true,
    },
    {
      accessorKey: 'groups',
      meta: { label: 'Groups', width: 190 },
      header: () => <span>Groups</span>,
      cell: ({ row }) => <BadgeList items={splitNames(row.original.groups ?? '')} label="Groups" />,
    },
    {
      accessorKey: 'roles',
      meta: { label: 'Roles', width: 138 },
      header: () => <span>Roles</span>,
      cell: ({ row }) => <BadgeList items={splitNames(row.original.roles ?? '')} label="Roles" />,
    },
    {
      accessorKey: 'name',
      meta: { label: 'Name', width: 160 },
      header: ({ column }) => <SortHeader label="Name" column={column} />,
      cell: ({ row }) => <Text size="sm">{row.original.name || '—'}</Text>,
      enableSorting: true,
    },
    {
      accessorKey: 'user_name',
      meta: { label: 'Username', width: 180 },
      header: () => <span>Username</span>,
      cell: ({ row }) => <Text size="sm">{row.original.user_name || '—'}</Text>,
    },
    {
      accessorKey: 'code',
      meta: { label: 'User code', width: 140 },
      header: () => <span>User Code</span>,
      cell: ({ row }) =>
        row.original.code ? <Text size="sm">{row.original.code}</Text> : <Text size="xs" c="dimmed">—</Text>,
    },
    {
      accessorKey: 'user_type',
      meta: { label: 'Type', width: 100 },
      header: ({ column }) => <SortHeader label="Type" column={column} />,
      cell: ({ row }) => (
        <Badge variant="light" color="gray" size="sm">
          {row.original.user_type}
        </Badge>
      ),
      enableSorting: true,
    },
    {
      accessorKey: 'created_at',
      meta: { label: 'Registered', width: 150 },
      header: ({ column }) => <SortHeader label="Registered" column={column} />,
      cell: ({ row }) => <AdminDateTime value={row.original.created_at} zoneless="utc" size="xs" c="dimmed" />,
      enableSorting: true,
    },
    {
      accessorKey: 'activated_at',
      meta: { label: 'Activated', width: 150 },
      header: ({ column }) => <SortHeader label="Activated" column={column} />,
      cell: ({ row }) =>
        row.original.activated_at ? (
          <AdminDateTime value={row.original.activated_at} zoneless="utc" size="xs" c="dimmed" />
        ) : (
          <Text size="xs" c="dimmed">
            —
          </Text>
        ),
      enableSorting: true,
    },
    {
      accessorKey: 'user_activity',
      meta: { label: 'Activity', width: 100 },
      header: () => <span>Activity</span>,
      cell: ({ row }) => (
        <Text size="xs" c="dimmed">
          {row.original.user_activity}
        </Text>
      ),
    },
  ];
}
