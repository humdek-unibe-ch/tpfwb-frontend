/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Badge, Group, Text, Tooltip } from '@mantine/core';
import { IconFlask } from '@tabler/icons-react';
import { formatClockOffset } from '../../../../../hooks/useUserTimeline';
import type { IUserBasic } from '../../../../../types/responses/admin/users.types';
import { displayNameOf } from './userLabels';

const TEST_BADGE_TOOLTIP =
  'Test participant: its records stay out of the data browser and exports unless asked';

export function UserIdentity({ user }: { user: IUserBasic }) {
  const clockOffset = user.test_clock_offset_seconds ?? 0;
  return (
    <div>
      <Group gap={6} wrap="nowrap">
        {user.is_test && (
          <Tooltip label={TEST_BADGE_TOOLTIP} withArrow>
            <Badge size="xs" variant="filled" color="dark" leftSection={<IconFlask size={12} />}>
              Test
            </Badge>
          </Tooltip>
        )}
        <Text size="sm" fw={600}>
          {displayNameOf(user)}
        </Text>
      </Group>
      <Group gap={6} wrap="nowrap">
        <Text size="xs" c="dimmed">
          {user.email}
        </Text>
        {user.is_test && clockOffset > 0 && (
          <Badge size="xs" variant="light" color="gray">
            Clock +{formatClockOffset(clockOffset)}
          </Badge>
        )}
      </Group>
    </div>
  );
}
