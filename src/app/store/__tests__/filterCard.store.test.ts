/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { DEVICE_COOKIES } from '../../../config/cookie-names';
import { readCookieValue } from '../../../utils/auth.utils';
import { resetDeviceStores } from '../deviceStore';

/** A new module instance, as after a reload: the store reads what the browser kept. */
async function freshHook() {
    vi.resetModules();
    const { useFilterCardOpen } = await import('../filterCard.store');
    return useFilterCardOpen;
}

describe('filter card of a list screen', () => {
    beforeEach(() => {
        resetDeviceStores();
        document.cookie = `${DEVICE_COOKIES.filters}=; max-age=0; path=/`;
    });

    it('is folded on a screen the person never opened', async () => {
        const useFilterCardOpen = await freshHook();
        const { result } = renderHook(() => useFilterCardOpen('users'));
        expect(result.current.opened).toBe(false);
    });

    it('stays open after a reload once opened, for that screen only', async () => {
        let useFilterCardOpen = await freshHook();
        const users = renderHook(() => useFilterCardOpen('users'));
        act(() => users.result.current.toggle());
        expect(users.result.current.opened).toBe(true);
        expect(readCookieValue(DEVICE_COOKIES.filters)).toContain('"users":true');

        useFilterCardOpen = await freshHook();
        const reloaded = renderHook(() => useFilterCardOpen('users'));
        await waitFor(() => expect(reloaded.result.current.opened).toBe(true));
        expect(renderHook(() => useFilterCardOpen('groups')).result.current.opened).toBe(false);
    });
});
