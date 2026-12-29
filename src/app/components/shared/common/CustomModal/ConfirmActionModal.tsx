/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { ModalWrapper } from './CustomModal';

export function ConfirmActionModal({
  opened,
  onClose,
  onConfirm,
  title,
  children,
  confirmLabel,
  isLoading,
}: {
  opened: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  isLoading?: boolean;
}) {
  return (
    <ModalWrapper
      opened={opened}
      onClose={onClose}
      title={title}
      size="md"
      disableScroll
      onCancel={onClose}
      onSave={onConfirm}
      saveLabel={confirmLabel}
      saveVariant="filled"
      saveColor="red"
      isLoading={isLoading}
    >
      {children}
    </ModalWrapper>
  );
}
