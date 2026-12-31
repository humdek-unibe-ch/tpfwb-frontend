/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { JSX } from 'react';
import { SegmentedControl, SimpleGrid, Skeleton } from '@mantine/core';
import { DASHBOARD_DAYS, dashboardSummaryParams, type TDashboardAddress } from '../../../../config/admin-first-read';
import type { IAnalyticsPlatformTotals, IAnalyticsSummary } from '../../../../types/responses/admin/analytics.types';
import { BlockCard } from '../shared/block-card';
import { KeyFigures, type IKeyFigure } from '../shared/key-figures';
import { ShortRanking } from '../shared/short-ranking';
import type { IRead } from './DashboardView';
import { DAYS_WORDS, failedText, MEASURE_WORDS, PLATFORM_WORDS, rangeText, wordFor, WORDS } from './dashboardWords';
import { VisitsLegend, VisitsLineChart } from './VisitsLineChart';
import classes from './DashboardView.module.css';

const choices = <T extends string>(values: readonly T[], words: Record<T, string>) =>
    values.map((value) => ({ value, label: words[value] }));

const PLATFORMS = choices(['all', 'web', 'mobile'] as const, PLATFORM_WORDS);
const DAYS = choices(DASHBOARD_DAYS, DAYS_WORDS);
const MEASURES = choices(['views', 'visitors'] as const, MEASURE_WORDS);
const CHOICE_CLASSES = { control: classes.choice, label: classes.choiceLabel };

const visitors = (value: number, hint?: string): IKeyFigure => ({
    value,
    label: wordFor(value, 'visitor', 'visitors'),
    hint,
});

const platformFigures = (name: string, totals: IAnalyticsPlatformTotals) => ({
    name,
    figures: [
        { value: totals.views, label: wordFor(totals.views, 'view', 'views') },
        visitors(totals.unique_visitors),
    ],
});

function Figures({ totals }: { totals: IAnalyticsSummary['totals'] }) {
    return (
        <KeyFigures
            groups={[
                {
                    figures: [
                        { value: totals.views, label: wordFor(totals.views, 'page view', 'page views') },
                        visitors(totals.unique_visitors, WORDS.visitorsHint),
                    ],
                },
                platformFigures(PLATFORM_WORDS.web, totals.web),
                platformFigures(PLATFORM_WORDS.mobile, totals.mobile),
            ]}
        />
    );
}

function Rankings({ summary, canOpenPages }: { summary: IAnalyticsSummary; canOpenPages: boolean }) {
    return (
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing={32} verticalSpacing={24} className={classes.rankings}>
            <ShortRanking
                title="Top pages"
                nameLabel="Name"
                detailLabel="Address"
                valueLabels={['Views', 'Visitors']}
                emptyText={WORDS.noPages}
                entries={summary.top_pages.map((page) => ({
                    key: String(page.page_id),
                    name: page.keyword,
                    href: canOpenPages ? `/admin/pages/${page.keyword}` : undefined,
                    detail: page.url ?? undefined,
                    values: [page.views, page.unique_visitors],
                }))}
            />
            <ShortRanking
                title="Traffic sources"
                nameLabel="Website"
                valueLabels={['Views']}
                emptyText={WORDS.noSources}
                entries={summary.referrers.map((source) => ({ key: source.host, name: source.host, values: [source.views] }))}
            />
        </SimpleGrid>
    );
}

function LoadingRankings() {
    return (
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing={32} verticalSpacing={24} className={classes.rankings} aria-hidden="true">
            {[5, 3].map((rows) => (
                <div key={rows} className={classes.loadingRows}>
                    <Skeleton height={14} width={120} />
                    {Array.from({ length: rows }, (_, row) => (
                        <Skeleton key={row} height={20} />
                    ))}
                </div>
            ))}
        </SimpleGrid>
    );
}

/** Visits over the chosen platform and days. While another choice loads, `summary.data` holds the last answer. */
export function VisitsCard({
    summary,
    address,
    today,
    canOpenPages,
    onAddress,
}: {
    summary: IRead<IAnalyticsSummary>;
    address: TDashboardAddress;
    today: string;
    canOpenPages: boolean;
    onAddress: (change: Partial<TDashboardAddress>) => void;
}): JSX.Element {
    const { data, error } = summary;
    const { from, to } = dashboardSummaryParams(address, today);
    const hasFailed = !data && Boolean(error);
    return (
        <BlockCard title="Visits">
            <div className={classes.choices}>
                <SegmentedControl
                    className={classes.wide}
                    classNames={CHOICE_CLASSES}
                    aria-label="Platform"
                    value={address.platform}
                    onChange={(platform) => onAddress({ platform })}
                    data={PLATFORMS}
                />
                <SegmentedControl
                    className={classes.wide}
                    classNames={CHOICE_CLASSES}
                    aria-label="Days"
                    value={address.days}
                    onChange={(days) => onAddress({ days })}
                    data={DAYS}
                />
                <span className={classes.range}>{rangeText(from, to, today)}</span>
            </div>
            <div className={classes.visits} data-dashboard="visits">
                {hasFailed ? (
                    <p className={classes.line}>{failedText(error ?? '')}</p>
                ) : (
                    <>
                        <div className={classes.figures}>
                            {data ? <Figures totals={data.totals} /> : <Skeleton height={18} width="80%" aria-hidden="true" />}
                        </div>
                        <div className={classes.chartRow}>
                            <SegmentedControl
                                classNames={CHOICE_CLASSES}
                                aria-label="Chart shows"
                                value={address.chart}
                                onChange={(chart) => onAddress({ chart })}
                                data={MEASURES}
                            />
                            <VisitsLegend platform={data?.range.platform ?? address.platform} />
                        </div>
                        <div className={classes.chart} data-dashboard="chart">
                            {!data ? (
                                <Skeleton height="100%" aria-hidden="true" />
                            ) : data.totals.views === 0 ? (
                                <p className={classes.empty}>{WORDS.noVisits}</p>
                            ) : (
                                <VisitsLineChart summary={data} days={address.days} measure={address.chart} />
                            )}
                        </div>
                        {data ? <Rankings summary={data} canOpenPages={canOpenPages} /> : <LoadingRankings />}
                    </>
                )}
            </div>
        </BlockCard>
    );
}
