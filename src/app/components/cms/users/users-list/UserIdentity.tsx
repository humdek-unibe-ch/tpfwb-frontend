/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Badge, Group, Paper, Text, Tooltip } from '@mantine/core';
import { formatClockOffset } from '../../../../../hooks/useUserTimeline';
import type { IUserBasic } from '../../../../../types/responses/admin/users.types';
import { displayNameOf } from './userLabels';

const TEST_BADGE_TOOLTIP =
  'Test participant: its records stay out of the data browser and exports unless asked';

export function UserIdentity({ user }: { user: IUserBasic }) {
  const clockOffset = user.test_clock_offset_seconds ?? 0;
  const identity = (
    <>
      <Group gap={6} wrap="nowrap">
        {user.is_test && (
          <Tooltip label={TEST_BADGE_TOOLTIP} withArrow>
            <Badge size="xs" variant="filled" color="gray">
              Test
            </Badge>
          </Tooltip>
        )}
        <Text size="sm" fw={600} className="wrap-anywhere">
          {displayNameOf(user)}
        </Text>
      </Group>
      <Group gap={6} wrap="nowrap">
        <Text size="xs" c="dimmed" className="wrap-anywhere">
          {user.email}
        </Text>
        {user.is_test && clockOffset > 0 && (
          <Badge size="xs" variant="light" color="gray">
            Clock +{formatClockOffset(clockOffset)}
          </Badge>
        )}
      </Group>
    </>
  );
  if (!user.is_test) return <div>{identity}</div>;
  return (
    <Paper withBorder w="fit-content" px="xs" py={4} bg="var(--mantine-color-default-hover)">
      {identity}
    </Paper>
  );
}
