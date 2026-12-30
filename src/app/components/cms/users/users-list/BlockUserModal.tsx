/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Text } from '@mantine/core';
import { ConfirmActionModal } from '../../../shared/common/CustomModal';

export function BlockUserModal({
  user,
  onClose,
  onConfirm,
  isLoading,
}: {
  user: { name: string; email: string } | null;
  onClose: () => void;
  onConfirm: () => void;
  isLoading: boolean;
}) {
  return (
    <ConfirmActionModal
      opened={user !== null}
      onClose={onClose}
      onConfirm={onConfirm}
      title={user ? `Block ${user.name}?` : 'Block user?'}
      confirmLabel="Block user"
      isLoading={isLoading}
    >
      {user ? (
        <Text size="sm">
          {`${user.name} (${user.email}) is signed out on every device and can no longer sign in. The data is kept. You can unblock at any time.`}
        </Text>
      ) : null}
    </ConfirmActionModal>
  );
}
