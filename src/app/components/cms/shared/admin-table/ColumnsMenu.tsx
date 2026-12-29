/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Button, Checkbox, Group, Popover, Stack, Text } from '@mantine/core';
import { IconColumns } from '@tabler/icons-react';
import type { RowData } from '@tanstack/react-table';
import { type AdminTable } from './adminTable';
import './columnMeta';

/** Today's Columns popover: hideable columns, locked core columns, Reset to default and Show all. */
export function ColumnsMenu<TData extends RowData>({ table }: { table: AdminTable<TData> }) {
  const listed = table.getAllLeafColumns().filter((column) => column.columnDef.meta?.label);
  const hideable = listed.filter((column) => column.getCanHide());
  const hiddenCount = hideable.filter((column) => !column.getIsVisible()).length;

  if (hideable.length === 0) return null;

  return (
    <Popover position="bottom-end" shadow="md" withinPortal hideDetached={false}>
      <Popover.Target>
        <Button variant="subtle" color="gray" size="xs" leftSection={<IconColumns size={14} />}>
          {hiddenCount > 0 ? `Columns (${hiddenCount} hidden)` : 'Columns'}
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs" role="group" aria-label="Show columns">
          <Text size="xs" fw={600} c="dimmed">
            Show columns
          </Text>
          {listed.map((column) => (
            <Checkbox
              key={column.id}
              size="xs"
              label={column.columnDef.meta?.label}
              checked={column.getCanHide() ? column.getIsVisible() : true}
              disabled={!column.getCanHide()}
              description={column.getCanHide() ? undefined : 'Always shown'}
              onChange={() => column.toggleVisibility()}
            />
          ))}
          <Group gap="xs">
            <Button variant="subtle" size="compact-xs" onClick={() => table.resetColumnVisibility()}>
              Reset to default
            </Button>
            {hiddenCount > 0 && (
              <Button variant="subtle" size="compact-xs" onClick={() => table.resetColumnVisibility(true)}>
                Show all
              </Button>
            )}
          </Group>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
