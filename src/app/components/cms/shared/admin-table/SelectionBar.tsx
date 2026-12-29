/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { ActionIcon, Checkbox, Group, Text } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconX } from '@tabler/icons-react';

export function SelectionBar({
  count,
  itemLabel,
  onClear,
  all,
  children,
  danger,
  phoneMenu,
}: {
  count: number;
  itemLabel: [one: string, many: string];
  onClear: () => void;
  all?: { checked: boolean; indeterminate: boolean; onChange: (checked: boolean) => void };
  children: ReactNode;
  danger?: ReactNode;
  phoneMenu?: ReactNode;
}) {
  const isPhone = useMediaQuery('(max-width: 47.99em)') ?? false;
  const noun = count === 1 ? itemLabel[0] : itemLabel[1];

  if (isPhone) {
    return (
      <Group
        role="region"
        aria-label="Bulk actions"
        wrap="nowrap"
        gap="sm"
        h={44}
        w="100%"
        justify="space-between"
      >
        {all && (
          <Checkbox
            aria-label={`Select all ${itemLabel[1]} on this page`}
            checked={all.checked}
            indeterminate={all.indeterminate}
            onChange={(event) => all.onChange(event.currentTarget.checked)}
          />
        )}
        <Text size="sm" fw={600}>
          {count} selected
        </Text>
        {children}
        {phoneMenu}
        <ActionIcon variant="subtle" color="gray" aria-label="Clear selection" onClick={onClear}>
          <IconX size={16} />
        </ActionIcon>
      </Group>
    );
  }

  return (
    <Group role="region" aria-label="Bulk actions" justify="space-between" wrap="wrap" gap="sm" w="100%">
      <Group gap="sm" wrap="wrap">
        <ActionIcon variant="subtle" color="gray" aria-label="Clear selection" onClick={onClear}>
          <IconX size={16} />
        </ActionIcon>
        <Text size="sm" fw={600}>
          {count} {noun} selected
        </Text>
        {children}
      </Group>
      {danger}
    </Group>
  );
}
