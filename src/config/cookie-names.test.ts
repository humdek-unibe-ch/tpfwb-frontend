/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The per-instance cookie suffix is computed once at module evaluation. On the
 * server it comes from `TPFWB_INSTANCE_ID`; in the browser it is read back
 * from `<html data-tpfwb-instance>` (mirrored there by the root layout). Every
 * case re-imports the module after arranging the relevant source.
 *
 * This is the regression guard for the shared-host bleed: many instances on
 * `localhost:<port>` must NOT share ANY cookie (cookies are scoped by host, not
 * port), or session, locale, theme and preview state mix across instances.
 */

/** Base (suffix-free) name of every cookie that must be namespaced per instance. */
const ALL_COOKIES = [
    ['AUTH_COOKIE', 'tpfwb_auth'],
    ['REFRESH_COOKIE', 'tpfwb_refresh'],
    ['IMPERSONATE_COOKIE', 'tpfwb_impersonate'],
    ['IMPERSONATE_TARGET_EMAIL_COOKIE', 'tpfwb_impersonate_target_email'],
    ['CSRF_COOKIE', 'tpfwb_csrf'],
    ['LANG_COOKIE', 'tpfwb_lang'],
    ['LOCALE_HINT_COOKIE', 'tpfwb_accept_locale'],
    ['PREVIEW_COOKIE', 'tpfwb_preview'],
    ['COLOR_SCHEME_COOKIE', 'tpfwb_color_scheme'],
    ['ADMIN_LOOK_COOKIE', 'tpfwb_admin_look'],
] as const;

// eslint-disable-next-line @typescript-eslint/consistent-type-imports -- `typeof import()` types the dynamically re-imported module; a static top-level import would execute the module at load time and defeat this test's per-case module reset.
type Mod = typeof import('./cookie-names');

/** Arrange the SERVER source (env var) and re-import the module. */
async function loadWithEnvInstanceId(id: string | undefined): Promise<Mod> {
    delete (globalThis as { document?: unknown }).document;
    if (id === undefined) delete process.env.TPFWB_INSTANCE_ID;
    else process.env.TPFWB_INSTANCE_ID = id;
    vi.resetModules();
    return import('./cookie-names');
}

/** Arrange the BROWSER source (`<html data-tpfwb-instance>`) and re-import. */
async function loadWithDomInstanceId(id: string): Promise<Mod> {
    delete process.env.TPFWB_INSTANCE_ID;
    (globalThis as { document?: unknown }).document = {
        documentElement: { dataset: { tpfwbInstance: id } },
    };
    vi.resetModules();
    try {
        return await import('./cookie-names');
    } finally {
        delete (globalThis as { document?: unknown }).document;
    }
}

describe('per-instance cookie names', () => {
    const ORIGINAL = process.env.TPFWB_INSTANCE_ID;

    afterEach(() => {
        if (ORIGINAL === undefined) delete process.env.TPFWB_INSTANCE_ID;
        else process.env.TPFWB_INSTANCE_ID = ORIGINAL;
        delete (globalThis as { document?: unknown }).document;
        vi.resetModules();
    });

    it('suffixes EVERY cookie with the instance id (server env source)', async () => {
        const m = await loadWithEnvInstanceId('dddddd');
        for (const [key, base] of ALL_COOKIES) {
            expect(String(m[key])).toBe(`${base}_dddddd`);
        }
        for (const [key, name] of Object.entries(m.DEVICE_COOKIES)) {
            expect(name).toBe(`tpfwb_ui_${key}_dddddd`);
        }
    });

    it('derives the same suffix in the browser from <html data-tpfwb-instance>', async () => {
        const m = await loadWithDomInstanceId('dddddd');
        for (const [key, base] of ALL_COOKIES) {
            expect(String(m[key])).toBe(`${base}_dddddd`);
        }
    });

    it('gives two instances different cookie names so one never reads the other', async () => {
        const ttt = await loadWithEnvInstanceId('ttt');
        const snapshot = ALL_COOKIES.map(([key]) => String(ttt[key]));
        const ddd = await loadWithEnvInstanceId('dddddd');
        ALL_COOKIES.forEach(([key], i) => {
            expect(String(ddd[key])).not.toBe(snapshot[i]);
        });
    });

    it('falls back to the historical single-instance names when no id is set', async () => {
        const m = await loadWithEnvInstanceId(undefined);
        for (const [key, base] of ALL_COOKIES) {
            expect(String(m[key])).toBe(base);
        }
    });

    it('strips characters that are not valid in a cookie name from the instance id', async () => {
        const m = await loadWithEnvInstanceId('a.b:c/d 1');
        expect(m.AUTH_COOKIE).toBe('tpfwb_auth_abcd1');
    });
});
