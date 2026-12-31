/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { dashboardSummaryParams } from '../admin-first-read';

const TODAY = '2026-12-30';

describe('dashboardSummaryParams', () => {
    it('asks 7 days from 2026-12-24, day', () => {
        expect(dashboardSummaryParams({ platform: 'all', days: '7' }, TODAY)).toEqual({
            from: '2026-12-24',
            to: TODAY,
            granularity: 'day',
            platform: 'all',
        });
    });

    it('asks 30 days from 2026-12-01, day', () => {
        expect(dashboardSummaryParams({ platform: 'all', days: '30' }, TODAY)).toEqual({
            from: '2026-12-01',
            to: TODAY,
            granularity: 'day',
            platform: 'all',
        });
    });

    it('asks 90 days from 2026-10-02, day', () => {
        expect(dashboardSummaryParams({ platform: 'web', days: '90' }, TODAY)).toEqual({
            from: '2026-10-02',
            to: TODAY,
            granularity: 'day',
            platform: 'web',
        });
    });

    it('asks 12 months from 2026-01-01, month', () => {
        expect(dashboardSummaryParams({ platform: 'all', days: '12m' }, TODAY)).toEqual({
            from: '2026-01-01',
            to: TODAY,
            granularity: 'month',
            platform: 'all',
        });
        expect(dashboardSummaryParams({ platform: 'all', days: '12m' }, '2027-01-31').from).toBe('2026-02-01');
    });

    it('asks all time from 2000-01-01, month', () => {
        expect(dashboardSummaryParams({ platform: 'mobile', days: 'all' }, TODAY)).toEqual({
            from: '2000-01-01',
            to: TODAY,
            granularity: 'month',
            platform: 'mobile',
        });
    });
});
