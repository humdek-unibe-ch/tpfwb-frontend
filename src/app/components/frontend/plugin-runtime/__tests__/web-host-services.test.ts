/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getWebHostServices, setWebHostServices } from '@tpfwb/shared/plugin-sdk';

const listMock = vi.hoisted(() => vi.fn());

vi.mock('../../../../../api/frontend/managed-users.api', () => ({
    ManagedUsersApi: {
        list: (...args: unknown[]) => listMock(...args),
    },
}));

import { registerWebHostServices } from '../register-web-host-services';

beforeEach(() => {
    listMock.mockReset().mockResolvedValue({
        items: [{ id: 2, label: 'Ada' }],
        total: 1,
        page: 1,
        page_size: 20,
    });
    setWebHostServices(null);
});

describe('web host users.searchManaged bridge (C6)', () => {
    it('registers searchManaged and forwards params unchanged', async () => {
        registerWebHostServices();
        registerWebHostServices();
        const data = await getWebHostServices()?.users.searchManaged({ search: 'an', page: 2 });
        expect(listMock).toHaveBeenCalledWith({ search: 'an', page: 2 });
        expect(data).toEqual({ items: [{ id: 2, label: 'Ada' }], total: 1, page: 1, page_size: 20 });
    });

    it('exposes realtime and pagePrompt from the address search', () => {
        const original = window.location;
        Object.defineProperty(window, 'location', {
            configurable: true,
            value: { ...original, search: '?prompt=11111111-1111-4111-8111-111111111111' },
        });
        registerWebHostServices();
        const host = getWebHostServices();
        expect(host?.realtime).toBeDefined();
        expect(host?.pagePrompt?.()).toBe('11111111-1111-4111-8111-111111111111');
        Object.defineProperty(window, 'location', { configurable: true, value: original });
    });
});