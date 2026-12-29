/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// react's `cache()` wraps the resolvers; pass the fn straight through so the
// test exercises the real implementation without an RSC request scope.
vi.mock('react', async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    return { ...actual, cache: <T,>(fn: T): T => fn };
});
vi.mock('next/headers', () => ({ cookies: vi.fn(), headers: vi.fn() }));

import { cookies } from 'next/headers';
import type { IAdminLook, TColorSchemeChoice } from '@tpfwb/shared';
import { DEFAULT_ADMIN_LOOK } from '../../../config/admin-look.config';
import { ADMIN_LOOK_COOKIE, AUTH_COOKIE, COLOR_SCHEME_COOKIE, IMPERSONATE_COOKIE } from '../../../config/cookie-names';
import { userDataEnvelope } from '../../../test-utils/userData';
import { resolveAdminLookSSR, resolveColorSchemeSSR } from '../server-fetch';

const TEAL: IAdminLook = { ...DEFAULT_ADMIN_LOOK, accent: 'teal' };
const INDIGO: IAdminLook = { ...DEFAULT_ADMIN_LOOK, accent: 'indigo', menu_collapsed: true };

function seedJar(values: Record<string, string>): void {
    vi.mocked(cookies).mockResolvedValue({
        get: (name: string) => (name in values ? { name, value: values[name] } : undefined),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
}

/** The backend's user-data answer. */
function answerUserData(color_scheme: TColorSchemeChoice | null, admin: IAdminLook = TEAL): void {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(userDataEnvelope({ color_scheme, admin }))));
}

beforeEach(() => {
    answerUserData('dark');
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the mode and the admin look of the first paint', () => {
    it('come from the account of the signed-in person, not from an older cookie', async () => {
        seedJar({ [AUTH_COOKIE]: 'tok', [COLOR_SCHEME_COOKIE]: 'light', [ADMIN_LOOK_COOKIE]: JSON.stringify(INDIGO) });

        await expect(resolveColorSchemeSSR()).resolves.toBe('dark');
        await expect(resolveAdminLookSSR()).resolves.toEqual(TEAL);
    });

    it('keep the mode of the browser for a person who never chose', async () => {
        answerUserData(null);
        seedJar({ [AUTH_COOKIE]: 'tok', [COLOR_SCHEME_COOKIE]: 'light' });

        await expect(resolveColorSchemeSSR()).resolves.toBe('light');
    });

    it('stay the administrator\'s own while acting as another person', async () => {
        seedJar({
            [AUTH_COOKIE]: 'tok',
            [IMPERSONATE_COOKIE]: 'imp',
            [COLOR_SCHEME_COOKIE]: 'light',
            [ADMIN_LOOK_COOKIE]: JSON.stringify(INDIGO),
        });

        await expect(resolveColorSchemeSSR()).resolves.toBe('light');
        await expect(resolveAdminLookSSR()).resolves.toEqual(INDIGO);
    });

    it('fall back to the defaults without an account or a cookie, and ask no backend for a guest', async () => {
        seedJar({});

        await expect(resolveColorSchemeSSR()).resolves.toBe('auto');
        await expect(resolveAdminLookSSR()).resolves.toEqual(DEFAULT_ADMIN_LOOK);
        expect(fetch).not.toHaveBeenCalled();
    });

    it('use the cookies while the backend restarts', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 503 })));
        seedJar({ [AUTH_COOKIE]: 'tok', [COLOR_SCHEME_COOKIE]: 'dark', [ADMIN_LOOK_COOKIE]: JSON.stringify(INDIGO) });

        await expect(resolveColorSchemeSSR()).resolves.toBe('dark');
        await expect(resolveAdminLookSSR()).resolves.toEqual(INDIGO);
    });
});
