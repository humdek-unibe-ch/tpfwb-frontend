/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Brand assets must stay byte-equal to the pinned `@tpfwb/shared` masters (D297).
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { BRAND_ASSETS } from '../brand.config';

const require = createRequire(import.meta.url);

describe('brand assets come from @tpfwb/shared (D297)', () => {
    it('icon.svg equals the shared master', () => {
        const local = readFileSync(join(process.cwd(), 'public', 'brand', 'icon.svg'));
        const shared = readFileSync(require.resolve('@tpfwb/shared/brand/icon.svg'));
        expect(local.equals(shared)).toBe(true);
        expect(local.subarray(0, 5).toString('utf8')).toBe('<?xml');
    });

    it('icon-negative.svg equals the shared master', () => {
        const local = readFileSync(join(process.cwd(), 'public', 'brand', 'icon-negative.svg'));
        const shared = readFileSync(require.resolve('@tpfwb/shared/brand/icon-negative.svg'));
        expect(local.equals(shared)).toBe(true);
    });

    it('every BRAND_ASSETS path exists under public/', () => {
        for (const value of Object.values(BRAND_ASSETS)) {
            const relative = value.replace(/^\//, '');
            expect(existsSync(join(process.cwd(), 'public', relative))).toBe(true);
        }
        expect(BRAND_ASSETS.favicon).toBe('/brand/icon.svg');
    });
});
