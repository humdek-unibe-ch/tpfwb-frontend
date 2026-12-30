/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    return { ...actual, cache: <T,>(fn: T): T => fn };
});
vi.mock('next/headers', () => ({ cookies: vi.fn(), headers: vi.fn() }));

import { cookies } from 'next/headers';
import { AUTH_COOKIE, LANG_COOKIE } from '../../../config/cookie-names';
import { resolveLanguageSSR } from '../server-fetch';

function visit(jar: Record<string, string>, ownLanguage: number | null = null): void {
    vi.mocked(cookies).mockResolvedValue({
        get: (name: string) => (name in jar ? { name, value: jar[name] } : undefined),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
    vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json({
        data: url.endsWith('/languages')
            ? [{ id: 1, locale: 'de-CH' }, { id: 2, locale: 'en-GB' }]
            : { id: 'p', language: { id: ownLanguage } },
    })));
}

afterEach(() => vi.unstubAllGlobals());

describe('the language of the first picture', () => {
    it('is the one of the account, also when the cookie of this browser says another', async () => {
        visit({ [AUTH_COOKIE]: 'tok', [LANG_COOKIE]: '2' }, 1);
        await expect(resolveLanguageSSR()).resolves.toMatchObject({ id: 1, htmlLang: 'de' });
    });

    it('is the one of the cookie for a guest and for an account without one', async () => {
        visit({ [LANG_COOKIE]: '2' });
        await expect(resolveLanguageSSR()).resolves.toMatchObject({ id: 2 });
        visit({ [AUTH_COOKIE]: 'tok', [LANG_COOKIE]: '2' });
        await expect(resolveLanguageSSR()).resolves.toMatchObject({ id: 2 });
    });
});
