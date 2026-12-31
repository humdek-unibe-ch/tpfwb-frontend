/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { JSX } from 'react';
import { SimpleGrid, Stack } from '@mantine/core';
import type { IAnalyticsSummary, IDashboardToday } from '../../../../types/responses/admin/analytics.types';
import type { TDashboardAddress } from '../../../../config/admin-first-read';
import { PageHeader } from '../../shared/common/PageHeader';
import { AttentionCard } from './AttentionCard';
import { JobsCard } from './JobsCard';
import { PeopleCard } from './PeopleCard';
import { VisitsCard } from './VisitsCard';
import { greetingText, WORDS } from './dashboardWords';
import classes from './DashboardView.module.css';

/** `data` undefined without an error = still loading. */
export interface IRead<T> {
    data?: T;
    error?: string;
}

export interface IDashboardRights {
    jobs: boolean;
    numbers: boolean;
    pages: boolean;
}

export interface IDashboardViewProps {
    userName: string | null;
    /** The UTC day, `YYYY-MM-DD`. */
    today: string;
    rights: IDashboardRights;
    attention: IRead<number>;
    operations: IRead<IDashboardToday>;
    summary: IRead<IAnalyticsSummary>;
    address: TDashboardAddress;
    onAddress: (change: Partial<TDashboardAddress>) => void;
}

/** The Dashboard: title row, the cards this person may see, and Visits. It asks the server for nothing. */
export function DashboardView({
    userName,
    today,
    rights,
    attention,
    operations,
    summary,
    address,
    onAddress,
}: IDashboardViewProps): JSX.Element {
    const cards = [
        rights.jobs && <AttentionCard key="attention" attention={attention} />,
        (rights.jobs || rights.numbers) && <JobsCard key="jobs" operations={operations} canOpen={rights.jobs} />,
        rights.numbers && <PeopleCard key="people" operations={operations} />,
    ].filter(Boolean);

    return (
        <Stack gap="md" className={classes.page}>
            <PageHeader title="Dashboard" note={greetingText(userName, today)} />
            {cards.length > 0 && (
                <SimpleGrid data-dashboard="today" cols={{ base: 1, md: cards.length }} spacing={16} verticalSpacing={16}>
                    {cards}
                </SimpleGrid>
            )}
            {rights.numbers && (
                <VisitsCard
                    summary={summary}
                    address={address}
                    today={today}
                    canOpenPages={rights.pages}
                    onAddress={onAddress}
                />
            )}
            <p className={classes.quiet}>{rights.numbers ? WORDS.anonymous : WORDS.noNumbers}</p>
        </Stack>
    );
}
