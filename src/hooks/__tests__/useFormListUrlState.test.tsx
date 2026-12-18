/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const nav = vi.hoisted(() => ({ listeners: new Set<() => void>(), searchParamsOverride: null as string | null }));

vi.mock('next/navigation', async () => {
    const react = await import('react');
    return {
        usePathname: () => '/contacts',
        useSearchParams: () => {
            const search = react.useSyncExternalStore(
                (notify) => {
                    nav.listeners.add(notify);
                    window.addEventListener('popstate', notify);
                    return () => {
                        nav.listeners.delete(notify);
                        window.removeEventListener('popstate', notify);
                    };
                },
                () => nav.searchParamsOverride ?? window.location.search,
                () => '',
            );
            return react.useMemo(() => new URLSearchParams(search), [search]);
        },
    };
});

import { useFormListUrlState } from '../useFormListUrlState';

beforeEach(() => {
    nav.searchParamsOverride = null;
    window.history.replaceState(null, '', '/');
});

describe('useFormListUrlState', () => {
    it('keeps filters from the URL when no control rules are given', () => {
        window.history.replaceState(null, '', '/contacts?contacts.f.department=Study%20Coordination');

        const { result } = renderHook(() => useFormListUrlState('contacts'));

        expect(result.current.urlError).toBeNull();
        expect(result.current.urlState.filters).toEqual({ department: 'Study Coordination' });
    });

    it('refuses an unknown filter only when control ids are declared', () => {
        window.history.replaceState(null, '', '/contacts?contacts.f.secret=1');

        const withRules = renderHook(() => useFormListUrlState('contacts', { controls: ['department'] }));
        expect(withRules.result.current.urlError?.reason).toBe('unknown_list_parameter');
        expect(withRules.result.current.urlState.filters).toEqual({});

        const withoutRules = renderHook(() => useFormListUrlState('contacts'));
        expect(withoutRules.result.current.urlError).toBeNull();
        expect(withoutRules.result.current.urlState.filters).toEqual({ secret: '1' });
    });

    it('opens a record by public id', () => {
        const record = '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b19';
        window.history.replaceState(null, '', `/contacts?contacts.record=${record}&contacts.mode=view`);

        const { result } = renderHook(() => useFormListUrlState('contacts'));

        expect(result.current.urlError).toBeNull();
        expect(result.current.urlState.record).toBe(record);
    });

    it('opens a record from the live address when Next search params are still empty', () => {
        const record = '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b19';
        nav.searchParamsOverride = '';
        window.history.replaceState(null, '', `/contacts?contacts.record=${record}&contacts.mode=view`);

        const { result } = renderHook(() => useFormListUrlState('contacts'));

        expect(result.current.search).toBe(`contacts.record=${record}&contacts.mode=view`);
        expect(result.current.urlState.record).toBe(record);
        expect(result.current.urlState.mode).toBe('view');
    });

    it('re-reads the live address after Back changes the query', async () => {
        window.history.replaceState(null, '', '/contacts?contacts.q=anna&contacts.page=2');
        const { result } = renderHook(() => useFormListUrlState('contacts'));
        expect(result.current.urlState.page).toBe(2);

        act(() => {
            window.history.replaceState(null, '', '/contacts?contacts.q=anna');
            window.dispatchEvent(new PopStateEvent('popstate'));
        });

        await waitFor(() => expect(result.current.urlState.page).toBe(1));
        expect(result.current.urlState.q).toBe('anna');
    });

    it('re-reads the live address after navigate writes a search', async () => {
        window.history.replaceState(null, '', '/contacts');
        const { result } = renderHook(() => useFormListUrlState('contacts'));

        act(() => {
            result.current.navigate({ type: 'search', q: 'anna' }, { replace: true });
        });

        expect(window.location.search).toBe('?contacts.q=anna');
        await waitFor(() => expect(result.current.urlState.q).toBe('anna'));
    });

    it('refuses an integer record id', () => {
        window.history.replaceState(null, '', '/contacts?contacts.record=17&contacts.mode=view');

        const { result } = renderHook(() => useFormListUrlState('contacts'));

        expect(result.current.urlError).not.toBeNull();
        expect(result.current.urlState.record).toBeNull();
    });
});
