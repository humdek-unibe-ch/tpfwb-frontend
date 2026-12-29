/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IUserBasic } from '../../../../../types/responses/admin/users.types';

export function displayNameOf(user: IUserBasic): string {
  return user.name || user.user_name || user.email;
}

export function splitNames(value: string): string[] {
  return value.split(/[,;]/).map((part) => part.trim()).filter(Boolean);
}

export function userActionBlocks(
  user: IUserBasic,
  ownPublicId: string | null,
): { impersonate?: string; clean?: string; remove?: string } {
  if (user.is_system) {
    return { impersonate: 'Built-in account', clean: 'Built-in account', remove: 'Built-in account' };
  }
  const blocks: { impersonate?: string; clean?: string; remove?: string } = {};
  if (user.blocked) blocks.impersonate = 'Blocked people cannot be impersonated';
  if (ownPublicId && user.public_id === ownPublicId) blocks.impersonate = 'This is you';
  return blocks;
}

export interface IUserListRights {
  canUpdate: boolean;
  canDelete: boolean;
  canBlock: boolean;
  canImpersonate: boolean;
}

export interface IUserRowHandlers {
  onView: (user: IUserBasic, opener: HTMLElement) => void;
  onEdit: (user: IUserBasic) => void;
  onHistory: (user: IUserBasic) => void;
  onMembershipHistory: (user: IUserBasic) => void;
  onSendActivation: (user: IUserBasic) => void;
  onImpersonate: (user: IUserBasic) => void;
  onToggleBlock: (user: IUserBasic) => void;
  onClean: (user: IUserBasic) => void;
  onDelete: (user: IUserBasic) => void;
}
