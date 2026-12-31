/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { JSX } from 'react';
import { Skeleton } from '@mantine/core';
import type { IDashboardToday } from '../../../../types/responses/admin/analytics.types';
import { BlockCard } from '../shared/block-card';
import { StatusBar } from '../shared/status-bar';
import type { IRead } from './DashboardView';
import { failedText, jobsSentence, LoadingLines, statusParts, testJobsLine, WORDS } from './dashboardWords';
import classes from './DashboardView.module.css';

/** Today's messages and tasks by status, and the way to their list for who may open it. */
export function JobsCard({ operations, canOpen }: { operations: IRead<IDashboardToday>; canOpen: boolean }): JSX.Element {
    const jobs = operations.data?.scheduled_jobs;
    const testLine = jobs ? testJobsLine(jobs.test_due_today) : null;
    return (
        <BlockCard
            title="Messages and tasks"
            link={canOpen ? { label: WORDS.jobsLink, href: '/admin/scheduled-jobs' } : undefined}
        >
            {jobs ? (
                <>
                    <p className={classes.line}>{jobsSentence(jobs)}</p>
                    <StatusBar label="Due today" parts={statusParts(jobs.by_status)} />
                    {testLine && <p className={classes.quiet}>{testLine}</p>}
                </>
            ) : operations.error ? (
                <p className={classes.line}>{failedText(operations.error)}</p>
            ) : (
                <>
                    <LoadingLines widths={['85%']} />
                    <div aria-hidden="true">
                        <Skeleton height={8} mb={8} />
                        <LoadingLines widths={['100%', '30%']} isQuiet />
                    </div>
                </>
            )}
        </BlockCard>
    );
}
