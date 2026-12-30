/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import type { ReactNode } from 'react';
import { useImportUsersCsv } from '../useUsers';
import { AdminUserApi } from '../../api/admin/user.api';

function wrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('useImportUsersCsv', () => {
  beforeEach(() => {
    vi.spyOn(notifications, 'show').mockImplementation(() => '');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows no message when rows failed', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    vi.spyOn(AdminUserApi, 'importUsersCsv').mockResolvedValue({
      imported: 17,
      skipped: 1,
      errors: [
        { row: 5, message: 'Invalid email address' },
        { row: 9, message: 'Email already in use' },
      ],
    });

    const { result } = renderHook(() => useImportUsersCsv(), { wrapper: wrapper(queryClient) });
    result.current.mutate(new File(['x'], 'people.csv', { type: 'text/csv' }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(notifications.show).toHaveBeenCalledTimes(0);
  });

  it('shows the green message when nothing failed', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    vi.spyOn(AdminUserApi, 'importUsersCsv').mockResolvedValue({
      imported: 3,
      skipped: 0,
      errors: [],
    });

    const { result } = renderHook(() => useImportUsersCsv(), { wrapper: wrapper(queryClient) });
    result.current.mutate(new File(['x'], 'people.csv', { type: 'text/csv' }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(notifications.show).toHaveBeenCalledTimes(1);
    expect(vi.mocked(notifications.show).mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ title: 'Import Complete', color: 'green' }),
    );
  });
});
