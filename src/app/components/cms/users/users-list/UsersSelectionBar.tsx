/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Button, Menu } from '@mantine/core';
import { IconDots } from '@tabler/icons-react';
import { SelectionBar } from '../../shared/admin-table';
import type { IUserListRights } from './userLabels';

export function UsersSelectionBar({
  count,
  rights,
  isBusy = false,
  all,
  onClear,
  onAddToGroup,
  onRemoveFromGroup,
  onSendActivation,
  onDelete,
}: {
  count: number;
  rights: IUserListRights;
  /** While an action on the ticked people runs, no second one starts. */
  isBusy?: boolean;
  all?: { checked: boolean; indeterminate: boolean; onChange: (checked: boolean) => void };
  onClear: () => void;
  onAddToGroup: () => void;
  onRemoveFromGroup: () => void;
  onSendActivation: () => void;
  onDelete: () => void;
}) {
  return (
    <SelectionBar
      count={count}
      itemLabel={['user', 'users']}
      onClear={onClear}
      all={all}
      danger={
        rights.canDelete ? (
          <Button color="red" variant="light" disabled={isBusy} onClick={onDelete}>
            Delete
          </Button>
        ) : undefined
      }
      phoneMenu={
        <Menu>
          <Menu.Target>
            <Button variant="subtle" color="gray" px={8} disabled={isBusy} aria-label="More bulk actions">
              <IconDots size={16} />
            </Button>
          </Menu.Target>
          <Menu.Dropdown>
            {rights.canUpdate && <Menu.Item onClick={onRemoveFromGroup}>Remove from group</Menu.Item>}
            {rights.canUpdate && <Menu.Item onClick={onSendActivation}>Send activation</Menu.Item>}
            {rights.canDelete && (
              <Menu.Item color="red" onClick={onDelete}>
                Delete
              </Menu.Item>
            )}
          </Menu.Dropdown>
        </Menu>
      }
    >
      {rights.canUpdate && (
        <Button variant="default" disabled={isBusy} onClick={onAddToGroup}>
          Add to group
        </Button>
      )}
      {rights.canUpdate && (
        <Button variant="default" disabled={isBusy} onClick={onRemoveFromGroup} visibleFrom="sm">
          Remove from group
        </Button>
      )}
      {rights.canUpdate && (
        <Button variant="default" disabled={isBusy} onClick={onSendActivation} visibleFrom="sm">
          Send activation
        </Button>
      )}
    </SelectionBar>
  );
}
