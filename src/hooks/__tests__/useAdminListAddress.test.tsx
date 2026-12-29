/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NuqsTestingAdapter, type UrlUpdateEvent } from 'nuqs/adapters/testing';
import { useListReturnHref, useListSearch, useRememberListAddress } from '../useAdminListAddress';

function SearchProbe() {
  const { search, setSearch, ready } = useListSearch('users');
  return (
    <div>
      <span data-testid="ready">{ready ? 'yes' : 'no'}</span>
      <span data-testid="search">{search}</span>
      <button type="button" onClick={() => setSearch('lena')}>
        search
      </button>
    </div>
  );
}

function ReturnProbe() {
  useRememberListAddress('users');
  const href = useListReturnHref('users', '/admin/users');
  return <span data-testid="href">{href}</span>;
}

describe('useAdminListAddress', () => {
  it('keeps the search in the tab and only a key in the address', async () => {
    sessionStorage.clear();
    let query = '';
    const { unmount } = render(
      <NuqsTestingAdapter hasMemory onUrlUpdate={(event: UrlUpdateEvent) => { query = event.queryString; }}>
        <SearchProbe />
      </NuqsTestingAdapter>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'search' }));
    await waitFor(() => expect(query).toMatch(/[?&]?s=[A-Za-z0-9]{8}/));
    expect(query).not.toContain('lena');
    const key = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query).get('s');
    expect(sessionStorage.getItem(`tpfwb-list-search:users:${key}`)).toBe('lena');
    unmount();

    render(
      <NuqsTestingAdapter searchParams={query.startsWith('?') ? query : `?${query}`} hasMemory>
        <SearchProbe />
      </NuqsTestingAdapter>,
    );
    await waitFor(() => expect(screen.getByTestId('search')).toHaveTextContent('lena'));
  });

  it('gives an empty search for a key this tab does not know', async () => {
    sessionStorage.clear();
    render(
      <NuqsTestingAdapter searchParams="?s=abcd1234" hasMemory>
        <SearchProbe />
      </NuqsTestingAdapter>,
    );
    await waitFor(() => expect(screen.getByTestId('ready')).toHaveTextContent('yes'));
    expect(screen.getByTestId('search')).toHaveTextContent('');
  });

  it('returns the remembered list address', async () => {
    sessionStorage.clear();
    window.history.replaceState(null, '', '/admin/users?status=active');
    render(
      <NuqsTestingAdapter searchParams="?status=active" hasMemory>
        <ReturnProbe />
      </NuqsTestingAdapter>,
    );
    await waitFor(() => expect(screen.getByTestId('href')).toHaveTextContent('/admin/users?status=active'));
  });
});
