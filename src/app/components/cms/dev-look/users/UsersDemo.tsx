/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useState } from 'react';
import { Button, Checkbox, Group, Menu, Stack, Switch, Text } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconBan,
  IconCircleCheck,
  IconClock,
  IconDots,
  IconFileExport,
  IconFileImport,
  IconPlus,
  IconUsers,
} from '@tabler/icons-react';
import { parseAsInteger, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useAdminTable } from '../../shared/admin-table/adminTable';
import { AdminListTable, ListSearch } from '../../shared/admin-table';
import { PageHeader } from '../../../shared/common/PageHeader';
import {
  FilterActions,
  FilterCard,
  FilterToggleButton,
  appliedFilterCount,
  sameFilterValues,
} from '../../../shared/common/FilterControls';
import { EmptyState } from '../../../shared/common/EmptyState';
import { ConfirmActionModal } from '../../../shared/common/CustomModal';
import { StatusTiles } from '../../shared/status-tiles';
import { USER_STATUS_LABELS } from '../../shared/user-status';
import { useAdminColumnVisibility } from '../../../../store/adminTableColumns.store';
import { useStatusTilesOpen } from '../../../../store/statusTiles.store';
import { useListSearch, useRememberListAddress } from '../../../../../hooks/useAdminListAddress';
import type { IUserBasic } from '../../../../../types/responses/admin/users.types';
import { userColumns, USERS_HIDDEN_AT_FIRST } from '../../users/users-list/userColumns';
import { UserPhoneItem } from '../../users/users-list/UserPhoneItem';
import { UsersSelectionBar } from '../../users/users-list/UsersSelectionBar';
import { UserView } from '../../users/users-list/UserView';
import { TestUsersHint } from '../../users/users-list/TestUsersHint';
import { UsersFilterFields, type IUsersFilterValue } from '../../users/users-list/UsersFilterFields';
import { displayNameOf, type IUserListRights, type IUserRowHandlers } from '../../users/users-list/userLabels';
import { DEMO_GROUPS, DEMO_ROLES, DEMO_USERS, demoDetails, demoStats, filterDemoUsers } from './demoUsers';

const SCREEN = 'users-demo';
const STATUSES = ['active', 'invited', 'imported', 'blocked'] as const;
const TESTS = ['hide', 'show', 'only'] as const;
const SORTS = ['id', 'email', 'name', 'user_name', 'last_login', 'created_at', 'activated_at', 'status', 'user_type'] as const;
const SORT_LABELS: Record<(typeof SORTS)[number], string> = {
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

function notDemo(): void {
  notifications.show({ message: 'Not part of the demo', color: 'gray' });
}

function appliedCountOf(query: {
  status: (typeof STATUSES)[number] | null;
  group: number | null;
  role: number | null;
  test: (typeof TESTS)[number];
  size: number;
}): number {
  return appliedFilterCount(
    {
      status: query.status ?? undefined,
      group: query.group ?? undefined,
      role: query.role ?? undefined,
      test: query.test === 'hide' ? undefined : query.test,
      size: query.size === 20 ? undefined : query.size,
    },
    {},
  );
}

export function UsersDemo() {
  useRememberListAddress(SCREEN);
  const { search, setSearch, ready } = useListSearch(SCREEN);
  const isPhone = useMediaQuery('(max-width: 47.99em)') ?? false;
  const statusTiles = useStatusTilesOpen(SCREEN);
  const [query, setQuery] = useQueryStates(
    {
      status: parseAsStringLiteral(STATUSES),
      group: parseAsInteger,
      role: parseAsInteger,
      test: parseAsStringLiteral(TESTS).withDefault('hide'),
      size: parseAsInteger.withDefault(20),
      sort: parseAsStringLiteral(SORTS).withDefault('email'),
      dir: parseAsStringLiteral(['asc', 'desc'] as const).withDefault('asc'),
      page: parseAsInteger.withDefault(1),
    },
    { history: 'replace' },
  );

  const [people, setPeople] = useState<IUserBasic[]>(DEMO_USERS);
  const [fewRights, setFewRights] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [selecting, setSelecting] = useState(false);
  const [openUser, setOpenUser] = useState<IUserBasic | null>(null);
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [blockUser, setBlockUser] = useState<IUserBasic | null>(null);
  const appliedDraft: IUsersFilterValue = {
    status: query.status ?? undefined,
    id_groups: query.group ?? undefined,
    id_roles: query.role ?? undefined,
    test_users: query.test,
    pageSize: query.size,
  };
  const appliedKey = `${query.status ?? ''}|${query.group ?? ''}|${query.role ?? ''}|${query.test}|${query.size}`;
  const [draft, setDraft] = useState<IUsersFilterValue>(appliedDraft);
  const [seenApplied, setSeenApplied] = useState(appliedKey);
  if (appliedKey !== seenApplied) {
    setSeenApplied(appliedKey);
    setDraft(appliedDraft);
  }

  const rights: IUserListRights = fewRights
    ? { canUpdate: false, canDelete: false, canBlock: false, canImpersonate: false }
    : { canUpdate: true, canDelete: true, canBlock: true, canImpersonate: true };

  const listed = ready
    ? filterDemoUsers(
        {
          search,
          status: query.status ?? undefined,
          id_groups: query.group ?? undefined,
          id_roles: query.role ?? undefined,
          test_users: query.test,
          page: query.page,
          pageSize: query.size,
          sort: query.sort,
          sortDirection: query.dir,
        },
        people,
      )
    : { users: [], totalCount: 0, hiddenTestUsers: 0 };
  const stats = demoStats(query.test, people);
  const isNarrowed = Boolean(search || query.status || query.group || query.role);

  const clearTicks = () => setSelectedIds(new Set());
  const closeView = useCallback(() => {
    setOpenUser(null);
  }, []);

  const handlers: IUserRowHandlers = {
    onView: (user, button) => {
      setOpenUser(user);
      setOpener(button);
    },
    onEdit: notDemo,
    onHistory: notDemo,
    onMembershipHistory: notDemo,
    onSendActivation: notDemo,
    onImpersonate: notDemo,
    onToggleBlock: (user) => {
      if (user.blocked) {
        setPeople((current) => current.map((row) => (row.id === user.id ? { ...row, blocked: false } : row)));
        setOpenUser((current) => (current?.id === user.id ? { ...current, blocked: false } : current));
        return;
      }
      setBlockUser(user);
    },
    onClean: notDemo,
    onDelete: notDemo,
  };

  const allSelected = listed.users.length > 0 && listed.users.every((user) => selectedIds.has(user.id));
  const someSelected = listed.users.some((user) => selectedIds.has(user.id));

  const columns = userColumns({
    rights,
    handlers,
    ownPublicId: null,
    selectedIds,
    allSelected,
    someSelected,
    onSelectAll: (checked) => setSelectedIds(checked ? new Set(listed.users.map((user) => user.id)) : new Set()),
    onToggleRow: (id, checked) =>
      setSelectedIds((current) => {
        const next = new Set(current);
        if (checked) next.add(id);
        else next.delete(id);
        return next;
      }),
  });

  const { columnVisibility, onColumnVisibilityChange, defaultColumnVisibility } = useAdminColumnVisibility(
    SCREEN,
    USERS_HIDDEN_AT_FIRST,
  );

  const table = useAdminTable({
    data: listed.users,
    columns,
    getRowId: (row) => String(row.id),
    manualSorting: true,
    manualPagination: true,
    state: {
      sorting: [{ id: query.sort, desc: query.dir === 'desc' }],
      columnVisibility,
    },
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater([{ id: query.sort, desc: query.dir === 'desc' }]) : updater;
      if (next[0] && (SORTS as readonly string[]).includes(next[0].id)) {
        clearTicks();
        void setQuery({ sort: next[0].id as (typeof SORTS)[number], dir: next[0].desc ? 'desc' : 'asc', page: 1 });
      }
    },
    onColumnVisibilityChange,
    initialState: { columnVisibility: defaultColumnVisibility },
    enableSortingRemoval: false,
  });

  const applyFilters = () => {
    clearTicks();
    void setQuery({
      status: draft.status ?? null,
      group: draft.id_groups ?? null,
      role: draft.id_roles ?? null,
      test: draft.test_users,
      size: draft.pageSize,
      page: 1,
    });
  };

  const resetFilters = () => {
    clearTicks();
    setSearch('');
    setDraft({ test_users: 'hide', pageSize: 20 });
    void setQuery({ status: null, group: null, role: null, test: 'hide', size: 20, sort: 'email', dir: 'asc', page: 1 });
  };

  const appliedCount = appliedCountOf(query);

  const selectionBar =
    selectedIds.size > 0 ? (
      <UsersSelectionBar
        count={selectedIds.size}
        rights={rights}
        all={
          isPhone
            ? {
                checked: allSelected,
                indeterminate: someSelected && !allSelected,
                onChange: (checked) => setSelectedIds(checked ? new Set(listed.users.map((user) => user.id)) : new Set()),
              }
            : undefined
        }
        onClear={clearTicks}
        onAddToGroup={notDemo}
        onRemoveFromGroup={notDemo}
        onSendActivation={notDemo}
        onDelete={notDemo}
      />
    ) : undefined;

  const hideableColumns = table.getAllLeafColumns().filter((column) => column.getCanHide() && column.columnDef.meta?.label);

  const titleActions = isPhone ? (
    <Group gap="xs">
      {!fewRights && (
        <Button leftSection={<IconPlus size={16} />} onClick={notDemo}>
          Add User
        </Button>
      )}
      <Menu closeOnItemClick={false}>
        <Menu.Target>
          <Button variant="default" px={8} aria-label="More title actions">
            <IconDots size={16} />
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          {!fewRights && (
            <Menu.Item
              closeMenuOnClick
              onClick={() => {
                setSelecting(true);
              }}
            >
              Select
            </Menu.Item>
          )}
          <Menu.Sub>
            <Menu.Sub.Target>
              <Menu.Sub.Item>Sort</Menu.Sub.Item>
            </Menu.Sub.Target>
            <Menu.Sub.Dropdown>
              {SORTS.map((id) => (
                <Menu.Item
                  key={id}
                  closeMenuOnClick
                  onClick={() => {
                    clearTicks();
                    const desc = query.sort === id ? query.dir !== 'desc' : false;
                    void setQuery({ sort: id, dir: desc ? 'desc' : 'asc', page: 1 });
                  }}
                >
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
              {hideableColumns.map((column) => (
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
          {!fewRights && (
            <Menu.Item closeMenuOnClick onClick={notDemo}>
              Import CSV
            </Menu.Item>
          )}
          <Menu.Item closeMenuOnClick onClick={notDemo}>
            Export
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </Group>
  ) : (
    <Group gap="xs">
      <FilterToggleButton screenId={SCREEN} appliedCount={appliedCount} onToggle={() => closeView()} />
      {!fewRights && (
        <Button variant="default" leftSection={<IconFileImport size={16} />} onClick={notDemo}>
          Import CSV
        </Button>
      )}
      <Button variant="default" leftSection={<IconFileExport size={16} />} onClick={notDemo}>
        Export
      </Button>
      {!fewRights && (
        <Button leftSection={<IconPlus size={16} />} onClick={notDemo}>
          Add User
        </Button>
      )}
    </Group>
  );

  return (
    <div
      onClickCapture={(event) => {
        const link = (event.target as HTMLElement).closest('a[href*="/timeline"]');
        if (link) {
          event.preventDefault();
          notDemo();
        }
      }}
    >
      <Stack gap="md">
        <PageHeader
          title="Users"
          sticky
          badge={stats.total}
          badgeAriaLabel="users"
          badgeToggle={{ opened: statusTiles.opened, onToggle: statusTiles.toggle, controls: 'users-demo-counts' }}
          note={
            <TestUsersHint
              hidden={listed.hiddenTestUsers}
              isNarrowed={isNarrowed}
              onShow={() => {
                setDraft((current) => ({ ...current, test_users: 'show' }));
                void setQuery({ test: 'show', page: 1 });
              }}
            />
          }
        >
          {titleActions}
        </PageHeader>

        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            Demo with made-up people. Nothing is saved.
          </Text>
          <Switch label="Few rights" checked={fewRights} onChange={(event) => setFewRights(event.currentTarget.checked)} />
        </Group>

        <StatusTiles
          noun="users"
          tiles={[
            { key: undefined, label: 'Total users', count: stats.total, color: 'accent', icon: IconUsers },
            { key: 'active', label: USER_STATUS_LABELS.active, count: stats.active, color: 'green', icon: IconCircleCheck },
            { key: 'invited', label: USER_STATUS_LABELS.invited, count: stats.invited, color: 'orange', icon: IconClock },
            { key: 'imported', label: USER_STATUS_LABELS.imported, count: stats.imported, color: 'grape', icon: IconFileImport },
            { key: 'blocked', label: USER_STATUS_LABELS.blocked, count: stats.blocked, color: 'red', icon: IconBan },
          ]}
          isLoading={false}
          activeKey={query.status ?? undefined}
          id="users-demo-counts"
          opened={statusTiles.opened}
          alwaysShowOther
        />

        <FilterCard
          screenId={SCREEN}
          actions={
            <FilterActions
              onApply={applyFilters}
              onReset={resetFilters}
              onRefresh={() => undefined}
              isApplyDisabled={sameFilterValues(
                {
                  status: draft.status,
                  group: draft.id_groups,
                  role: draft.id_roles,
                  test: draft.test_users,
                  size: draft.pageSize,
                },
                {
                  status: query.status ?? undefined,
                  group: query.group ?? undefined,
                  role: query.role ?? undefined,
                  test: query.test,
                  size: query.size,
                },
              )}
            />
          }
        >
          <UsersFilterFields value={draft} onChange={setDraft} groups={DEMO_GROUPS} roles={DEMO_ROLES} />
        </FilterCard>

        <AdminListTable
          table={table}
          itemLabel="users"
          isFirstLoad={!ready}
          isEmpty={ready && listed.users.length === 0}
          emptyState={
            <EmptyState
              title="No users found"
              description={isNarrowed ? 'Try adjusting your search or filters' : 'Get started by creating your first user'}
            />
          }
          pagination={{
            page: query.page,
            pageSize: query.size,
            totalPages: Math.max(1, Math.ceil(listed.totalCount / query.size)),
            totalCount: listed.totalCount,
            onPageChange: (page) => {
              clearTicks();
              void setQuery({ page });
            },
          }}
          search={
            <ListSearch
              value={search}
              onSearch={(text) => {
                clearTicks();
                setSearch(text);
                void setQuery({ page: 1 });
              }}
              label="Search users"
              placeholder="Search by name, e-mail or code"
            />
          }
          searchAside={
            isPhone ? (
              <FilterToggleButton screenId={SCREEN} appliedCount={appliedCount} iconOnly onToggle={() => closeView()} />
            ) : undefined
          }
          selectionBar={selectionBar}
          openRowId={openUser ? String(openUser.id) : undefined}
          renderPhoneItem={(row) => (
            <UserPhoneItem
              row={row}
              rights={rights}
              handlers={handlers}
              ownPublicId={null}
              selected={selectedIds.has(row.original.id)}
              onToggle={(checked) =>
                setSelectedIds((current) => {
                  const next = new Set(current);
                  if (checked) next.add(row.original.id);
                  else next.delete(row.original.id);
                  return next;
                })
              }
              selecting={selecting || selectedIds.size > 0}
            />
          )}
        />
      </Stack>

      {openUser && (
        <UserView
          user={openUser}
          details={demoDetails(openUser)}
          languageName="English"
          canUpdate={rights.canUpdate}
          onEdit={notDemo}
          onClose={closeView}
          returnFocusTo={opener}
        />
      )}

      <ConfirmActionModal
        opened={blockUser !== null}
        onClose={() => setBlockUser(null)}
        onConfirm={() => {
          if (!blockUser) return;
          setPeople((current) => current.map((row) => (row.id === blockUser.id ? { ...row, blocked: true } : row)));
          setOpenUser((current) => (current?.id === blockUser.id ? { ...current, blocked: true } : current));
          setBlockUser(null);
        }}
        title={blockUser ? `Block ${displayNameOf(blockUser)}?` : 'Block user?'}
        confirmLabel="Block user"
      >
        {blockUser
          ? `${displayNameOf(blockUser)} (${blockUser.email}) is signed out on every device and can no longer sign in. The data is kept. You can unblock at any time.`
          : null}
      </ConfirmActionModal>
    </div>
  );
}
