/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { playwrightTargets } from '../../../scripts/e2e-playwright-args.mjs';

describe('playwrightTargets', () => {
    it('runs only the folder when no spec is named', () => {
        expect(playwrightTargets('e2e/golden', [])).toEqual(['e2e/golden']);
    });

    it('keeps the folder when the extra arguments are flags alone', () => {
        expect(playwrightTargets('e2e/golden', ['--trace', 'off'])).toEqual(['e2e/golden', '--trace', 'off']);
    });

    it('runs only the named spec', () => {
        expect(playwrightTargets('e2e/golden', ['e2e/golden/a.spec.ts'])).toEqual(['e2e/golden/a.spec.ts']);
    });

    it('keeps a Windows spec path and flags as given', () => {
        expect(playwrightTargets('e2e/golden', ['e2e\\golden\\a.spec.ts', '--trace', 'off'])).toEqual([
            'e2e\\golden\\a.spec.ts',
            '--trace',
            'off',
        ]);
    });
});
