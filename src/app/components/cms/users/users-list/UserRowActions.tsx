/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { ActionIcon, Group, Menu, Text, Tooltip } from '@mantine/core';
import {
  IconDots,
  IconEdit,
  IconEye,
  IconTimeline,
} from '@tabler/icons-react';
import Link from 'next/link';
import { useRef } from 'react';
import type { IUserBasic } from '../../../../../types/responses/admin/users.types';
import { displayNameOf, userActionBlocks, type IUserListRights, type IUserRowHandlers } from './userLabels';

function BlockedItem({
  label,
  reason,
  color,
  onClick,
}: {
  label: string;
  reason?: string;
  color?: string;
  onClick: () => void;
}) {
  return (
    <Menu.Item disabled={Boolean(reason)} color={color} onClick={onClick}>
      {label}
      {reason && (
        <Text size="xs" c="dimmed">
          {reason}
        </Text>
      )}
    </Menu.Item>
  );
}

export function UserRowActions({
  user,
  rights,
  handlers,
  ownPublicId,
  compact = false,
}: {
  user: IUserBasic;
  rights: IUserListRights;
  handlers: IUserRowHandlers;
  ownPublicId: string | null;
  compact?: boolean;
}) {
  const name = displayNameOf(user);
  const blocks = userActionBlocks(user, ownPublicId);
  const canBlock = rights.canBlock;
  // The view gives the focus back to what opened it; a menu entry is gone by then, the dots are not.
  const dotsRef = useRef<HTMLButtonElement>(null);

  const view = (
    <Tooltip label="View" withArrow>
      <ActionIcon
        variant="subtle"
        color="gray"
        aria-label={`View ${name}`}
        onClick={(event) => handlers.onView(user, event.currentTarget)}
      >
        <IconEye size={16} />
      </ActionIcon>
    </Tooltip>
  );

  const timeline = (
    <Tooltip label="Timeline" withArrow>
      <ActionIcon
        component={Link}
        href={`/admin/users/${user.id}/timeline`}
        variant="subtle"
        color="gray"
        aria-label={`Timeline of ${name}`}
      >
        <IconTimeline size={16} />
      </ActionIcon>
    </Tooltip>
  );

  const edit = rights.canUpdate ? (
    <Tooltip label="Edit" withArrow>
      <ActionIcon
        variant="subtle"
        color="gray"
        aria-label={`Edit ${name}`}
        onClick={() => handlers.onEdit(user)}
      >
        <IconEdit size={16} />
      </ActionIcon>
    </Tooltip>
  ) : null;

  const dots = (
    <Menu shadow="md" width={240} position="bottom-end" withArrow>
      <Menu.Target>
        <Tooltip label="More actions" withArrow>
          <ActionIcon ref={dotsRef} variant="subtle" color="gray" aria-label={`More actions for ${name}`}>
            <IconDots size={16} />
          </ActionIcon>
        </Tooltip>
      </Menu.Target>
      <Menu.Dropdown>
        {compact && (
          <>
            <Menu.Item onClick={(event) => handlers.onView(user, dotsRef.current ?? event.currentTarget)}>View</Menu.Item>
            <Menu.Item component={Link} href={`/admin/users/${user.id}/timeline`}>
              Timeline
            </Menu.Item>
          </>
        )}
        <Menu.Item onClick={() => handlers.onHistory(user)}>History</Menu.Item>
        <Menu.Item onClick={() => handlers.onMembershipHistory(user)}>Membership history</Menu.Item>
        {rights.canUpdate && (
          <Menu.Item onClick={() => handlers.onSendActivation(user)}>Send activation mail</Menu.Item>
        )}
        {rights.canImpersonate && (
          <BlockedItem
            label="Impersonate user"
            reason={blocks.impersonate}
            onClick={() => handlers.onImpersonate(user)}
          />
        )}
        {(rights.canUpdate || rights.canImpersonate || canBlock || rights.canDelete) && <Menu.Divider />}
        {canBlock && (
          <Menu.Item onClick={() => handlers.onToggleBlock(user)}>
            {user.blocked ? 'Unblock user' : 'Block user'}
          </Menu.Item>
        )}
        {rights.canUpdate && (
          <BlockedItem
            label="Clean user data"
            reason={blocks.clean}
            color="red"
            onClick={() => handlers.onClean(user)}
          />
        )}
        {rights.canDelete && (
          <BlockedItem
            label="Delete user"
            reason={blocks.remove}
            color="red"
            onClick={() => handlers.onDelete(user)}
          />
        )}
      </Menu.Dropdown>
    </Menu>
  );

  return (
    <Group gap={0} wrap="nowrap">
      {!compact && view}
      {!compact && timeline}
      {edit}
      {dots}
    </Group>
  );
}

export type { IUserListRights, IUserRowHandlers };
