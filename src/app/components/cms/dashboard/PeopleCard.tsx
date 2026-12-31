/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { JSX } from 'react';
import type { IDashboardToday } from '../../../../types/responses/admin/analytics.types';
import { BlockCard } from '../shared/block-card';
import type { IRead } from './DashboardView';
import { failedText, LoadingLines, peopleSentence, tablesLine, testPeopleLine, visitsSentence, WORDS } from './dashboardWords';
import classes from './DashboardView.module.css';

/** Who sent entries and signed in today, today's visits, and how much data there is. */
export function PeopleCard({ operations }: { operations: IRead<IDashboardToday> }): JSX.Element {
    const { data, people, visits } = operations.data ?? {};
    // An answer without these parts for a person who may read them: nothing to show, and nothing more will come.
    const error = operations.data ? WORDS.noAnswer : operations.error;
    const testLine = data && people ? testPeopleLine(data, people) : null;
    return (
        <BlockCard title="People">
            {data && people && visits ? (
                <>
                    <p className={classes.line}>{peopleSentence(data, people)}</p>
                    <p className={classes.line}>{visitsSentence(visits)}</p>
                    {testLine && <p className={classes.quiet}>{testLine}</p>}
                    <p className={`${classes.quiet} ${classes.last}`}>{tablesLine(data)}</p>
                </>
            ) : error ? (
                <p className={classes.line}>{failedText(error)}</p>
            ) : (
                <>
                    <LoadingLines widths={['100%', '55%']} />
                    <LoadingLines widths={['95%', '60%']} />
                    <div className={classes.last}>
                        <LoadingLines widths={['75%']} isQuiet />
                    </div>
                </>
            )}
        </BlockCard>
    );
}
