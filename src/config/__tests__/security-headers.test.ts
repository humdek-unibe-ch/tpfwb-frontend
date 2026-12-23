/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import createNextConfig from '../../../next.config.mjs';

function headersFor(
    rules: Array<{ source: string; headers: Array<{ key: string; value: string }> }>,
    path: string,
): Record<string, string> {
    const found: Record<string, string> = {};
    for (const rule of rules) {
        const pattern = new RegExp(`^${rule.source.replace('/:path*', '(?:/.*)?')}$`);
        const matches = rule.source === '/:path*'
            ? true
            : rule.source === '/((?!api/).*)'
                ? !path.startsWith('/api/')
                : pattern.test(path);
        if (!matches) {
            continue;
        }
        for (const header of rule.headers) {
            found[header.key] = header.value;
        }
    }
    return found;
}

describe('security headers', () => {
    it('sets the four headers for / and no frame policy for /api/', async () => {
        const config = createNextConfig('phase-production-build');
        const rules = await config.headers?.();
        expect(rules).toBeDefined();

        const page = headersFor(rules ?? [], '/');
        expect(page['X-Content-Type-Options']).toBe('nosniff');
        expect(page['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
        expect(page['X-Frame-Options']).toBe('SAMEORIGIN');
        expect(page['Content-Security-Policy']).toBe("frame-ancestors 'self'");

        const api = headersFor(rules ?? [], '/api/assets/x');
        expect(api['Content-Security-Policy']).toBeUndefined();
        expect(api['X-Frame-Options']).toBeUndefined();
    });
});
