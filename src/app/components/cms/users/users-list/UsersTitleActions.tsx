/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Button, Checkbox, Menu } from '@mantine/core';
import { IconDots, IconFileExport, IconFileImport, IconPlus } from '@tabler/icons-react';
import { USERS_SORTS } from '../../../../../config/admin-first-read';
import type { IUserBasic } from '../../../../../types/responses/admin/users.types';
import { FilterToggleButton } from '../../../shared/common/FilterControls';
import type { AdminTable } from '../../shared/admin-table/adminTable';
import type { TUsersSort } from './useUsersListState';

const SORT_LABELS: Record<TUsersSort, string> = {
  id: 'ID',
  email: 'User',
  name: 'Name',
  user_name: 'Username',
  last_login: 'Last login',
  created_at: 'Registered',
  activated_at: 'Activated',
  status: 'Status',
  user_type: 'Type',
};

/** The buttons of the title row; on a phone Add User and the dots, because Filters stands beside the search (D417). */
export function UsersTitleActions({
  isPhone,
  table,
  sort,
  canCreate,
  canSelect,
  isExporting,
  appliedFilters,
  onFilters,
  onSort,
  onSelect,
  onCreate,
  onImport,
  onExport,
}: {
  isPhone: boolean;
  table: AdminTable<IUserBasic>;
  sort: { id: TUsersSort; descending: boolean };
  canCreate: boolean;
  canSelect: boolean;
  isExporting: boolean;
  appliedFilters: number;
  onFilters: () => void;
  onSort: (sort: TUsersSort, descending: boolean) => void;
  onSelect: () => void;
  onCreate?: () => void;
  onImport?: () => void;
  onExport: () => void;
}) {
  const addUser = canCreate && (
    <Button leftSection={<IconPlus size={16} />} onClick={onCreate}>
      Add User
    </Button>
  );

  if (!isPhone) {
    return (
      <>
        <FilterToggleButton screenId="users" appliedCount={appliedFilters} onToggle={onFilters} />
        {canCreate && (
          <Button variant="default" leftSection={<IconFileImport size={16} />} onClick={onImport}>
            Import CSV
          </Button>
        )}
        <Button variant="default" leftSection={<IconFileExport size={16} />} onClick={onExport} loading={isExporting}>
          Export
        </Button>
        {addUser}
      </>
    );
  }

  const columns = table.getAllLeafColumns().filter((column) => column.getCanHide() && column.columnDef.meta?.label);
  return (
    <>
      {addUser}
      <Menu closeOnItemClick={false}>
        <Menu.Target>
          <Button variant="default" px={8} aria-label="More title actions" loading={isExporting}>
            <IconDots size={16} />
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          {canSelect && (
            <Menu.Item closeMenuOnClick onClick={onSelect}>
              Select
            </Menu.Item>
          )}
          <Menu.Sub>
            <Menu.Sub.Target>
              <Menu.Sub.Item>Sort</Menu.Sub.Item>
            </Menu.Sub.Target>
            <Menu.Sub.Dropdown>
              {USERS_SORTS.map((id) => (
                <Menu.Item key={id} closeMenuOnClick onClick={() => onSort(id, sort.id === id && !sort.descending)}>
                  {SORT_LABELS[id]}
                </Menu.Item>
              ))}
            </Menu.Sub.Dropdown>
          </Menu.Sub>
          <Menu.Sub>
            <Menu.Sub.Target>
              <Menu.Sub.Item>Columns</Menu.Sub.Item>
            </Menu.Sub.Target>
            <Menu.Sub.Dropdown>
              {columns.map((column) => (
                <Menu.Item key={column.id}>
                  <Checkbox
                    size="xs"
                    label={column.columnDef.meta?.label}
                    checked={column.getIsVisible()}
                    onChange={() => column.toggleVisibility()}
                  />
                </Menu.Item>
              ))}
            </Menu.Sub.Dropdown>
          </Menu.Sub>
          <Menu.Divider />
          {canCreate && (
            <Menu.Item closeMenuOnClick onClick={onImport}>
              Import CSV
            </Menu.Item>
          )}
          <Menu.Item closeMenuOnClick onClick={onExport}>
            Export
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </>
  );
}
