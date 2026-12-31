/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { JSX } from 'react';
import { LineChart } from '@mantine/charts';
import { dashboardSummaryParams, type TDashboardAddress } from '../../../../config/admin-first-read';
import type {
    IAnalyticsSeriesPoint,
    IAnalyticsSummary,
    TAnalyticsPlatform,
} from '../../../../types/responses/admin/analytics.types';
import { chartLabel, numberText, periodText, PLATFORM_WORDS } from './dashboardWords';
import classes from './DashboardView.module.css';

const LINES: Record<'web' | 'mobile', LineChart.Series> = {
    web: { name: PLATFORM_WORDS.web, color: 'var(--mantine-color-text)' },
    mobile: { name: PLATFORM_WORDS.mobile, color: 'var(--mantine-color-dimmed)', strokeDasharray: '4 4' },
};

const linesOf = (platform: TAnalyticsPlatform) =>
    platform === 'all' ? [LINES.web, LINES.mobile] : [LINES[platform]];

/** Which line is which, beside the choice of what the chart counts. */
export function VisitsLegend({ platform }: { platform: TAnalyticsPlatform }): JSX.Element {
    return (
        <div className={classes.legend}>
            {linesOf(platform).map((line) => (
                <span key={line.name} className={classes.legendItem}>
                    <svg width="20" height="2" aria-hidden="true">
                        <line
                            x1="0"
                            y1="1"
                            x2="20"
                            y2="1"
                            stroke={line.color}
                            strokeWidth="2"
                            strokeDasharray={line.strokeDasharray}
                        />
                    </svg>
                    {line.name}
                </span>
            ))}
        </div>
    );
}

/**
 * Every day or month of the range. The server leaves out those without a visit, so they get 0 here. All time
 * begins with its first month that has visits: its range begins in 2000.
 */
function filledSeries({ range, series }: IAnalyticsSummary): IAnalyticsSeriesPoint[] {
    const isMonth = range.granularity === 'month';
    const keyOf = (day: string) => (isMonth ? day.slice(0, 7) : day);
    const known = new Map(series.map((point) => [point.period, point]));
    const isAllTime = range.from === dashboardSummaryParams({ platform: 'all', days: 'all' }, range.to).from;
    const first = isAllTime && series.length > 0 ? keyOf(series[0].period) : keyOf(range.from);
    const last = keyOf(range.to);
    const cursor = new Date(`${isMonth ? `${first}-01` : first}T00:00:00Z`);
    const filled: IAnalyticsSeriesPoint[] = [];
    for (let period = first; period <= last; period = keyOf(cursor.toISOString().slice(0, 10))) {
        filled.push(known.get(period) ?? { period, web_views: 0, mobile_views: 0, web_uniques: 0, mobile_uniques: 0 });
        if (isMonth) cursor.setUTCMonth(cursor.getUTCMonth() + 1);
        else cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return filled;
}

/** Round steps from 0 up to the highest point: 0, 100, 200, 300. */
function roundTicks(highest: number): number[] {
    const raw = Math.max(1, highest / 4);
    const power = 10 ** Math.floor(Math.log10(raw));
    const step = Math.max(1, ([1, 2, 2.5, 5, 10].find((factor) => factor * power >= raw) ?? 10) * power);
    const whole = Number.isInteger(step) ? step : 5 * power;
    return Array.from({ length: Math.max(1, Math.ceil(highest / whole)) + 1 }, (_, index) => index * whole);
}

/** Visits on the web and in the app over the chosen days. The arrow keys read its points. */
export function VisitsLineChart({
    summary,
    days,
    measure,
}: {
    summary: IAnalyticsSummary;
    days: TDashboardAddress['days'];
    measure: TDashboardAddress['chart'];
}): JSX.Element {
    const { granularity, platform } = summary.range;
    const isViews = measure === 'views';
    // The written date is the key, so that the tooltip and the keyboard both say it.
    const points = filledSeries(summary).map((point) => ({
        period: periodText(point.period, granularity),
        web: isViews ? point.web_views : point.web_uniques,
        mobile: isViews ? point.mobile_views : point.mobile_uniques,
    }));
    const data = points.map((point) => ({ period: point.period, [LINES.web.name]: point.web, [LINES.mobile.name]: point.mobile }));
    const ticks = roundTicks(Math.max(0, ...points.flatMap((point) => [point.web, point.mobile])));
    const label = chartLabel(platform, days, measure);
    return (
        <LineChart
            className={classes.lineChart}
            h={220}
            data={data}
            dataKey="period"
            series={linesOf(platform)}
            curveType="linear"
            withDots={false}
            strokeWidth={2}
            gridAxis="x"
            gridColor="var(--admin-line)"
            gridProps={{ strokeDasharray: 'none' }}
            tickLine="none"
            valueFormatter={numberText}
            role="group"
            aria-label={label}
            lineChartProps={{ title: label, margin: { top: 8, right: granularity === 'month' ? 28 : 18, bottom: 0, left: 10 } }}
            // Without dots Mantine draws none while one points either; a single point needs one to be seen.
            lineProps={(line) => ({
                activeDot: { r: 4, fill: line.color, stroke: line.color },
                ...(data.length === 1 ? { dot: { r: 3, fill: line.color, stroke: line.color } } : {}),
            })}
            xAxisProps={{ minTickGap: 24, interval: 'equidistantPreserveStart' }}
            yAxisProps={{ width: 'auto', allowDecimals: false, domain: [0, ticks[ticks.length - 1]], ticks }}
        />
    );
}
