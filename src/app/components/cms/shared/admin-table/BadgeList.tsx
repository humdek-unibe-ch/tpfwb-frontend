/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Badge, Group, Tooltip } from '@mantine/core';

export function BadgeList({ items, label }: { items: string[]; label: string }) {
  if (items.length === 0) return '—';

  const extra = items.length - 1;
  const body = (
    <Group gap={4} wrap="nowrap" tabIndex={extra > 0 ? 0 : undefined} aria-label={`${label}: ${items.join(', ')}`}>
      <Badge variant="light" color="gray">
        {items[0]}
      </Badge>
      {extra > 0 && (
        <Badge variant="light" color="gray">
          +{extra}
        </Badge>
      )}
    </Group>
  );

  if (extra === 0) return body;

  return (
    <Tooltip label={items.join(', ')} withArrow>
      {body}
    </Tooltip>
  );
}
