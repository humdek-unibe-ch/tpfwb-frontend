/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo, useState } from 'react';
import { useQueryStates } from 'nuqs';
import { useListSearch, useRememberListAddress } from '../../../../../hooks/useAdminListAddress';
import { USERS_ADDRESS, usersListParams, type USERS_SORTS } from '../../../../../config/admin-first-read';
import type { IUsersListParams } from '../../../../../types/responses/admin/users.types';
import type { IUsersFilterValue } from './UsersFilterFields';

/** What `useAdminTable` and the phone's Sort menu can sort by. */
export type TUsersSort = (typeof USERS_SORTS)[number];

const NO_FILTERS: IUsersFilterValue = { test_users: 'hide', pageSize: 20 };

/**
 * Search, filters, sorting and page of the Users list. They are kept in the address, the text of the search in the
 * tab (D414), so a reload and Back bring them back. `draft` is what the filter card shows before Apply Filters.
 */
export function useUsersListState(): {
  /** What the list asks the server for. */
  applied: IUsersListParams;
  draft: IUsersFilterValue;
  setDraft: (next: IUsersFilterValue) => void;
  apply: () => void;
  reset: () => void;
  setSort: (sort: TUsersSort, descending: boolean) => void;
  setPage: (page: number) => void;
  setSearch: (text: string) => void;
  showTestUsers: () => void;
  /** False only until the tab has been asked for the text of the search. */
  ready: boolean;
} {
  useRememberListAddress('users');
  const { search, setSearch, ready } = useListSearch('users');
  const [address, setAddress] = useQueryStates(USERS_ADDRESS, { history: 'replace' });
  const applied = useMemo(() => usersListParams(address, search), [address, search]);

  const appliedFilters: IUsersFilterValue = {
    status: applied.status,
    id_groups: applied.id_groups,
    id_roles: applied.id_roles,
    test_users: address.test,
    pageSize: address.size,
  };
  const [draft, setDraft] = useState(appliedFilters);
  const filtersKey = JSON.stringify(appliedFilters);
  const [seenFiltersKey, setSeenFiltersKey] = useState(filtersKey);
  if (filtersKey !== seenFiltersKey) {
    setSeenFiltersKey(filtersKey);
    setDraft(appliedFilters);
  }

  return {
    applied,
    draft,
    setDraft,
    apply: () => {
      void setAddress({
        status: draft.status ?? null,
        group: draft.id_groups ?? null,
        role: draft.id_roles ?? null,
        test: draft.test_users,
        size: draft.pageSize,
        page: 1,
      });
    },
    reset: () => {
      setDraft(NO_FILTERS);
      setSearch('');
      void setAddress(null);
    },
    setSort: (sort, descending) => void setAddress({ sort, dir: descending ? 'desc' : 'asc', page: 1 }),
    setPage: (page) => void setAddress({ page }),
    setSearch: (text) => {
      setSearch(text);
      void setAddress({ page: 1 });
    },
    showTestUsers: () => void setAddress({ test: 'show', page: 1 }),
    ready,
  };
}
