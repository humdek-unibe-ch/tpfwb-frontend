/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { createContext, useContext } from 'react';
import { Checkbox } from '@mantine/core';
import type { IUserBasic } from '../../../../../types/responses/admin/users.types';
import { UserRowActions } from './UserRowActions';
import type { IUserListRights, IUserRowHandlers } from './userLabels';

/**
 * What the cells of the Users table need from the list. It comes through a context and not through the column
 * definitions: a new definition would draw every cell anew, and the button that opened a view or a menu would be gone
 * when the focus goes back to it.
 */
export interface IUserCells {
  rights: IUserListRights;
  handlers: IUserRowHandlers;
  ownPublicId: string | null;
  selectedIds: Set<number>;
  allSelected: boolean;
  someSelected: boolean;
  onSelectAll: (checked: boolean) => void;
  onToggleRow: (id: number, checked: boolean) => void;
}

const UserCellsContext = createContext<IUserCells | null>(null);
export const UserCellsProvider = UserCellsContext.Provider;

function useUserCells(): IUserCells {
  const cells = useContext(UserCellsContext);
  if (!cells) throw new Error('The cells of the Users table stand inside UserCellsProvider.');
  return cells;
}

export function SelectAllBox() {
  const { allSelected, someSelected, onSelectAll } = useUserCells();
  return (
    <Checkbox
      aria-label="Select all users on this page"
      checked={allSelected}
      indeterminate={someSelected && !allSelected}
      onChange={(event) => onSelectAll(event.currentTarget.checked)}
    />
  );
}

export function SelectBox({ user }: { user: IUserBasic }) {
  const { selectedIds, onToggleRow } = useUserCells();
  return (
    <Checkbox
      aria-label={`Select ${user.email}`}
      checked={selectedIds.has(user.id)}
      onChange={(event) => onToggleRow(user.id, event.currentTarget.checked)}
    />
  );
}

export function ActionsCell({ user }: { user: IUserBasic }) {
  const { rights, handlers, ownPublicId } = useUserCells();
  return <UserRowActions user={user} rights={rights} handlers={handlers} ownPublicId={ownPublicId} />;
}
