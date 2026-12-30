/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { useUsersListState } from '../useUsersListState';

const DEFAULTS = {
  page: 1,
  pageSize: 20,
  search: '',
  status: undefined,
  id_groups: undefined,
  id_roles: undefined,
  test_users: 'hide',
  sort: 'email',
  sortDirection: 'asc',
};

function stateAt(searchParams: string) {
  let query = searchParams;
  const { result } = renderHook(() => useUsersListState(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <NuqsTestingAdapter searchParams={searchParams} hasMemory onUrlUpdate={(event) => { query = event.queryString; }}>
        {children}
      </NuqsTestingAdapter>
    ),
  });
  return { result, queryNow: () => query };
}

describe('useUsersListState', () => {
  beforeEach(() => sessionStorage.clear());

  it('reads the address, and Reset goes back to the defaults', async () => {
    const { result, queryNow } = stateAt('?status=active&page=2');
    expect(result.current.applied).toEqual({ ...DEFAULTS, status: 'active', page: 2 });
    expect(result.current.draft).toEqual({ status: 'active', test_users: 'hide', pageSize: 20 });

    act(() => result.current.reset());
    await waitFor(() => expect(result.current.applied).toEqual(DEFAULTS));
    await waitFor(() => expect(queryNow()).toBe(''));
  });

  it('shows test participants and keeps the other filters', async () => {
    const { result } = stateAt('?status=active&group=4&page=2');
    act(() => result.current.showTestUsers());
    await waitFor(() =>
      expect(result.current.applied).toEqual({ ...DEFAULTS, status: 'active', id_groups: 4, test_users: 'show' }),
    );
    expect(result.current.draft.test_users).toBe('show');
  });

  it('applies the draft from the first page on and leaves the defaults out of the address', async () => {
    const { result, queryNow } = stateAt('?page=3&sort=name');
    act(() => result.current.setDraft({ id_roles: 7, test_users: 'hide', pageSize: 50 }));
    expect(result.current.applied.id_roles).toBeUndefined();
    act(() => result.current.apply());
    await waitFor(() =>
      expect(result.current.applied).toEqual({ ...DEFAULTS, id_roles: 7, pageSize: 50, sort: 'name' }),
    );
    await waitFor(() => expect(Object.fromEntries(new URLSearchParams(queryNow()))).toEqual({ role: '7', size: '50', sort: 'name' }));
  });

  it('falls back to the defaults for values the list does not know', () => {
    const { result } = stateAt('?status=lost&size=7&test=perhaps&sort=password&page=-4');
    expect(result.current.applied).toEqual(DEFAULTS);
  });
});
