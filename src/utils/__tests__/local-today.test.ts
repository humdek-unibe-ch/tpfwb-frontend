/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, describe, expect, it } from 'vitest';
import { localToday } from '../date-time.utils';

describe('localToday', () => {
    const previousTz = process.env.TZ;

    afterEach(() => {
        if (previousTz === undefined) {
            delete process.env.TZ;
        } else {
            process.env.TZ = previousTz;
        }
    });

    it('is the local day after midnight', () => {
        process.env.TZ = 'Europe/Zurich';
        expect(localToday(new Date('2027-01-12T23:30:00Z'))).toBe('2027-01-13');
    });
});
