/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { JSX } from 'react';
import { BlockCard } from '../shared/block-card';
import type { IRead } from './DashboardView';
import { attentionSentence, failedText, LoadingLines, WORDS } from './dashboardWords';
import classes from './DashboardView.module.css';

/** How many things need attention, and the way to their list. */
export function AttentionCard({ attention }: { attention: IRead<number> }): JSX.Element {
    return (
        <BlockCard title="Needs attention" link={{ label: WORDS.attentionLink, href: '/admin/attention' }}>
            {attention.data !== undefined ? (
                <p className={classes.line}>{attentionSentence(attention.data)}</p>
            ) : attention.error ? (
                <p className={classes.line}>{failedText(attention.error)}</p>
            ) : (
                <LoadingLines widths={['80%']} />
            )}
        </BlockCard>
    );
}
