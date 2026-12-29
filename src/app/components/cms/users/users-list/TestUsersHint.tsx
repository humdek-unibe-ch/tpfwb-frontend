/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Anchor, Group, Text } from '@mantine/core';

export function TestUsersHint({
  hidden,
  isNarrowed,
  onShow,
}: {
  hidden: number;
  isNarrowed: boolean;
  onShow: () => void;
}) {
  if (hidden <= 0) return null;
  const noun = hidden === 1 ? 'test user' : 'test users';
  const text = isNarrowed
    ? hidden === 1
      ? '1 test user also matches'
      : `${hidden} test users also match`
    : `${hidden} ${noun} hidden`;
  return (
    <Group gap={6} wrap="nowrap">
      <Text size="sm" c="dimmed">
        {text}
      </Text>
      <Anchor component="button" type="button" size="sm" onClick={onShow}>
        Show
      </Anchor>
    </Group>
  );
}
