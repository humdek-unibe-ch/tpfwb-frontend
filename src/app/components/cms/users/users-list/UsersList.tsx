/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button, Stack } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconBan, IconCircleCheck, IconClock, IconFileImport, IconUsers } from '@tabler/icons-react';
import { useAllGroups } from '../../../../../hooks/useGroups';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import { useAllRoles } from '../../../../../hooks/useRoles';
import { useAuthUser } from '../../../../../hooks/useUserData';
import {
  useBulkAddUsersToGroup,
  useBulkDeleteUsers,
  useBulkRemoveUsersFromGroup,
  useBulkSendActivation,
  useExportUsersCsv,
  useUser,
  useUsers,
  useUsersStats,
} from '../../../../../hooks/useUsers';
import type { IUserBasic } from '../../../../../types/responses/admin/users.types';
import { useAdminColumnVisibility } from '../../../../store/adminTableColumns.store';
import { setFilterCardOpen } from '../../../../store/filterCard.store';
import { useStatusTilesOpen } from '../../../../store/statusTiles.store';
import { EmptyState } from '../../../shared/common/EmptyState';
import {
  appliedFilterCount,
  FilterActions,
  FilterCard,
  FilterToggleButton,
  sameFilterValues,
} from '../../../shared/common/FilterControls';
import { PageHeader } from '../../../shared/common/PageHeader';
import { RevisionHistoryModal } from '../../../shared/history';
import { AdminListTable, ListSearch } from '../../shared/admin-table';
import { useAdminTable } from '../../shared/admin-table/adminTable';
import { StatusTiles } from '../../shared/status-tiles';
import { USER_STATUS_LABELS } from '../../shared/user-status';
import { BulkDeleteUsersModal } from './BulkDeleteUsersModal';
import { BulkGroupMembershipModal } from './BulkGroupMembershipModal';
import { TestUsersHint } from './TestUsersHint';
import { UserCellsProvider } from './UserCells';
import { userColumns, USERS_HIDDEN_AT_FIRST } from './userColumns';
import { displayNameOf, type IUserListRights, type IUserRowHandlers } from './userLabels';
import { UserPhoneItem } from './UserPhoneItem';
import { UsersFilterFields } from './UsersFilterFields';
import { UsersSelectionBar } from './UsersSelectionBar';
import { UsersTitleActions } from './UsersTitleActions';
import { UserView } from './UserView';
import { useUsersListState, type TUsersSort } from './useUsersListState';

const SCREEN = 'users';

interface IUsersListProps {
  onCreateUser?: () => void;
  onImportUsers?: () => void;
  onEditUser?: (userId: number) => void;
  onDeleteUser?: (userId: number, email: string) => void;
  onToggleBlock?: (user: IUserBasic) => void;
  onSendActivationMail?: (userId: number) => void;
  onImpersonateUser?: (userId: number) => void;
  onCleanUserData?: (userId: number, email: string) => void;
  permissions?: Partial<IUserListRights> & { canCreate?: boolean };
}

/** The Users screen: the model of every admin list (D405), drawn from `concepts/design/screens/users/screen.md`. */
export function UsersList({
  onCreateUser,
  onImportUsers,
  onEditUser,
  onDeleteUser,
  onToggleBlock,
  onSendActivationMail,
  onImpersonateUser,
  onCleanUserData,
  permissions = {},
}: IUsersListProps) {
  const list = useUsersListState();
  const { applied, draft, ready, setPage } = list;
  const isPhone = useMediaQuery('(max-width: 47.99em)') ?? false;
  const statusTiles = useStatusTilesOpen(SCREEN);

  const rights: IUserListRights = {
    canUpdate: permissions.canUpdate ?? false,
    canDelete: permissions.canDelete ?? false,
    canBlock: permissions.canBlock ?? false,
    canImpersonate: permissions.canImpersonate ?? false,
  };
  const canCreate = permissions.canCreate ?? false;

  const { data: usersData, error, refetch, isPlaceholderData } = useUsers(applied, { enabled: ready, keepPrevious: true });
  const { data: stats, isLoading: isLoadingStats, isError: isStatsError } = useUsersStats(applied.test_users);
  const { data: groupsData } = useAllGroups();
  const { data: rolesData } = useAllRoles();
  const { languages, defaultLanguage } = usePublicLanguages();
  const { user: self } = useAuthUser();
  const ownPublicId = self?.id ?? null;
  const users = usersData?.users ?? [];

  // The page in the address may be gone, for example after everybody on the last one was deleted: go to the last page.
  const lastPage = usersData?.pagination.totalPages ?? 0;
  const isPastEnd = !isPlaceholderData && users.length === 0 && lastPage > 0 && (applied.page ?? 1) > lastPage;
  useEffect(() => {
    if (isPastEnd) setPage(lastPage);
  }, [isPastEnd, lastPage, setPage]);

  const bulkAddToGroup = useBulkAddUsersToGroup();
  const bulkRemoveFromGroup = useBulkRemoveUsersFromGroup();
  const bulkSendActivation = useBulkSendActivation();
  const bulkDelete = useBulkDeleteUsers();
  const exportCsv = useExportUsersCsv();
  const isBulkBusy =
    bulkAddToGroup.isPending || bulkRemoveFromGroup.isPending || bulkSendActivation.isPending || bulkDelete.isPending;

  const [groupMode, setGroupMode] = useState<'add' | 'remove' | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [historyOf, setHistoryOf] = useState<{ kind: 'user' | 'membership'; user: IUserBasic } | null>(null);

  // The ticks belong to the rows on screen: another search, filter, sorting or page clears them.
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  /** On a phone the tick boxes stand there after "Select". */
  const [selecting, setSelecting] = useState(false);
  const clearTicks = () => {
    setSelectedIds(new Set());
    setSelecting(false);
  };
  const appliedKey = JSON.stringify(applied);
  const [seenAppliedKey, setSeenAppliedKey] = useState(appliedKey);
  if (appliedKey !== seenAppliedKey) {
    setSeenAppliedKey(appliedKey);
    if (selectedIds.size > 0) setSelectedIds(new Set());
  }

  const allSelected = users.length > 0 && users.every((user) => selectedIds.has(user.id));
  const someSelected = users.some((user) => selectedIds.has(user.id));
  const selectAll = (checked: boolean) => setSelectedIds(checked ? new Set(users.map((user) => user.id)) : new Set());
  const toggleRow = (id: number, checked: boolean) =>
    setSelectedIds((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });

  // The view shows a person of the list, so it closes when they are no longer among the rows.
  const [viewed, setViewed] = useState<{ id: number; opener: HTMLElement } | null>(null);
  const viewedUser = viewed ? users.find((user) => user.id === viewed.id) : undefined;
  if (viewed && usersData && !viewedUser) setViewed(null);
  const viewedDetails = useUser(viewedUser?.id ?? 0);
  const languageOf = (id: number | null | undefined): string =>
    (languages.find((language) => language.id === id) ?? defaultLanguage)?.language ?? '—';

  const handlers: IUserRowHandlers = {
    onView: (user, opener) => setViewed({ id: user.id, opener }),
    onEdit: (user) => onEditUser?.(user.id),
    onHistory: (user) => setHistoryOf({ kind: 'user', user }),
    onMembershipHistory: (user) => setHistoryOf({ kind: 'membership', user }),
    onSendActivation: (user) => onSendActivationMail?.(user.id),
    onImpersonate: (user) => onImpersonateUser?.(user.id),
    onToggleBlock: (user) => onToggleBlock?.(user),
    onClean: (user) => onCleanUserData?.(user.id, user.email),
    onDelete: (user) => onDeleteUser?.(user.id, user.email),
  };

  // A click on Filters closes an open view and shows the card (D423), also when the card was open behind it.
  const filtersClicked = () => {
    if (!viewedUser) return;
    setViewed(null);
    setFilterCardOpen(SCREEN, true);
  };

  const canSelect = rights.canUpdate || rights.canDelete;
  const columns = useMemo(() => userColumns(canSelect), [canSelect]);
  // An id of its own: columns kept from before the redesign neither bring the ID back nor hide the icons (D416).
  const { columnVisibility, onColumnVisibilityChange, defaultColumnVisibility } = useAdminColumnVisibility(
    'users-list',
    USERS_HIDDEN_AT_FIRST,
  );
  const sorting = [{ id: applied.sort ?? 'email', desc: applied.sortDirection === 'desc' }];
  const table = useAdminTable({
    data: users,
    columns,
    getRowId: (row) => String(row.id),
    manualSorting: true,
    manualPagination: true,
    state: { sorting, columnVisibility },
    onSortingChange: (updater) => {
      const [next] = typeof updater === 'function' ? updater(sorting) : updater;
      if (next) list.setSort(next.id as TUsersSort, next.desc);
    },
    onColumnVisibilityChange,
    initialState: { columnVisibility: defaultColumnVisibility },
    enableSortingRemoval: false,
  });

  const appliedFilters = {
    status: applied.status,
    id_groups: applied.id_groups,
    id_roles: applied.id_roles,
    test_users: applied.test_users,
  };
  const appliedCount = appliedFilterCount(appliedFilters, { test_users: 'hide' });
  const isNarrowed = Boolean(applied.search || applied.status || applied.id_groups || applied.id_roles);

  const emptyText = () => {
    if (isNarrowed || applied.test_users === 'only') return 'Try adjusting your search or filters';
    return canCreate ? 'Get started by creating your first user' : 'There is nobody here you may see';
  };

  return (
    <>
      <Stack gap="md">
        <PageHeader
          title="Users"
          sticky
          badge={stats?.total}
          badgeLoading={isLoadingStats}
          badgeAriaLabel="users"
          badgeToggle={{ opened: statusTiles.opened, onToggle: statusTiles.toggle, controls: 'users-counts' }}
          note={
            <TestUsersHint
              hidden={usersData?.hidden_test_users ?? 0}
              isNarrowed={isNarrowed}
              onShow={list.showTestUsers}
            />
          }
        >
          <UsersTitleActions
            isPhone={isPhone}
            table={table}
            sort={{ id: applied.sort as TUsersSort, descending: applied.sortDirection === 'desc' }}
            canCreate={canCreate}
            canSelect={canSelect}
            isExporting={exportCsv.isPending}
            appliedFilters={appliedCount}
            onFilters={filtersClicked}
            onSort={list.setSort}
            onSelect={() => setSelecting(true)}
            onCreate={onCreateUser}
            onImport={onImportUsers}
            onExport={() => exportCsv.mutate(applied)}
          />
        </PageHeader>

        <StatusTiles
          noun="users"
          tiles={[
            { key: undefined, label: 'Total users', count: stats?.total, color: 'accent', icon: IconUsers },
            { key: 'active', label: USER_STATUS_LABELS.active, count: stats?.active, color: 'green', icon: IconCircleCheck },
            { key: 'invited', label: USER_STATUS_LABELS.invited, count: stats?.invited, color: 'orange', icon: IconClock },
            { key: 'imported', label: USER_STATUS_LABELS.imported, count: stats?.imported, color: 'grape', icon: IconFileImport },
            { key: 'blocked', label: USER_STATUS_LABELS.blocked, count: stats?.blocked, color: 'red', icon: IconBan },
          ]}
          isLoading={isLoadingStats}
          isError={isStatsError}
          activeKey={applied.status}
          id="users-counts"
          opened={statusTiles.opened}
          alwaysShowOther
        />

        <FilterCard
          screenId={SCREEN}
          actions={
            <FilterActions
              onApply={list.apply}
              onReset={list.reset}
              onRefresh={refetch}
              isApplyDisabled={sameFilterValues(draft, { ...appliedFilters, pageSize: applied.pageSize })}
            />
          }
        >
          <UsersFilterFields
            value={draft}
            onChange={list.setDraft}
            groups={groupsData?.groups ?? []}
            roles={rolesData?.roles ?? []}
          />
        </FilterCard>

        <UserCellsProvider
          value={{
            rights,
            handlers,
            ownPublicId,
            selectedIds,
            allSelected,
            someSelected,
            onSelectAll: selectAll,
            onToggleRow: toggleRow,
          }}
        >
          <AdminListTable
            table={table}
            itemLabel="users"
            isFirstLoad={(usersData === undefined && !error) || isPastEnd}
            isEmpty={usersData !== undefined && users.length === 0 && !isPastEnd}
            emptyState={<EmptyState title="No users found" description={emptyText()} />}
            errorState={
              error && usersData === undefined ? (
                <EmptyState
                  title="The users could not be loaded."
                  description="Check your connection, then try again."
                  action={
                    <Button variant="default" onClick={() => void refetch()}>
                      Try again
                    </Button>
                  }
                />
              ) : undefined
            }
            pagination={usersData?.pagination && !isPastEnd ? { ...usersData.pagination, onPageChange: setPage } : undefined}
            search={
              <ListSearch
                value={applied.search ?? ''}
                onSearch={list.setSearch}
                label="Search users"
                placeholder="Search by name, e-mail or code"
              />
            }
            searchAside={<FilterToggleButton screenId={SCREEN} appliedCount={appliedCount} iconOnly onToggle={filtersClicked} />}
            selectionBar={
              selectedIds.size > 0 ? (
                <UsersSelectionBar
                  count={selectedIds.size}
                  rights={rights}
                  isBusy={isBulkBusy}
                  all={{ checked: allSelected, indeterminate: someSelected && !allSelected, onChange: selectAll }}
                  onClear={clearTicks}
                  onAddToGroup={() => setGroupMode('add')}
                  onRemoveFromGroup={() => setGroupMode('remove')}
                  onSendActivation={() => bulkSendActivation.mutate([...selectedIds], { onSuccess: clearTicks })}
                  onDelete={() => setBulkDeleteOpen(true)}
                />
              ) : undefined
            }
            openRowId={viewedUser ? String(viewedUser.id) : undefined}
            renderPhoneItem={(row) => (
              <UserPhoneItem
                row={row}
                rights={rights}
                handlers={handlers}
                ownPublicId={ownPublicId}
                selected={selectedIds.has(row.original.id)}
                onToggle={(checked) => toggleRow(row.original.id, checked)}
                selecting={selecting || selectedIds.size > 0}
              />
            )}
          />
        </UserCellsProvider>
      </Stack>

      {viewed && viewedUser && (
        <UserView
          key={viewedUser.id}
          user={viewedUser}
          details={viewedDetails.data}
          isLoading={viewedDetails.isPending}
          error={viewedDetails.isError && !viewedDetails.data ? 'The details could not be loaded.' : undefined}
          languageName={languageOf(viewedDetails.data?.id_languages)}
          canUpdate={rights.canUpdate}
          onEdit={() => onEditUser?.(viewedUser.id)}
          onClose={() => setViewed(null)}
          returnFocusTo={viewed.opener}
        />
      )}

      <BulkGroupMembershipModal
        opened={groupMode !== null}
        onClose={() => setGroupMode(null)}
        mode={groupMode ?? 'add'}
        selectedCount={selectedIds.size}
        onConfirm={(groupIds) => {
          const mutation = groupMode === 'remove' ? bulkRemoveFromGroup : bulkAddToGroup;
          mutation.mutate(
            { userIds: [...selectedIds], groupIds },
            {
              onSuccess: () => {
                setGroupMode(null);
                clearTicks();
              },
            },
          );
        }}
        isLoading={bulkAddToGroup.isPending || bulkRemoveFromGroup.isPending}
      />

      <BulkDeleteUsersModal
        opened={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        users={users.filter((user) => selectedIds.has(user.id))}
        onConfirm={() =>
          bulkDelete.mutate([...selectedIds], {
            onSuccess: () => {
              setBulkDeleteOpen(false);
              clearTicks();
            },
          })
        }
        isLoading={bulkDelete.isPending}
      />

      {historyOf && (
        <RevisionHistoryModal
          opened
          onClose={() => setHistoryOf(null)}
          kind={historyOf.kind}
          itemId={historyOf.user.id}
          title={`History · ${historyOf.kind === 'user' ? 'user' : 'groups and roles of'} ${displayNameOf(historyOf.user)}`}
        />
      )}
    </>
  );
}
