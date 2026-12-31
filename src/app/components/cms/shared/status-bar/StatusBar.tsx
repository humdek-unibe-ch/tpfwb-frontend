/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { JSX } from 'react';
import { Group, Progress, Text } from '@mantine/core';
import classes from './StatusBar.module.css';

export interface IStatusBarPart {
    key: string;
    /** "done" */
    label: string;
    count: number;
    /** A Mantine colour name. */
    color: string;
    isBad?: boolean;
}

const wordsOf = (part: IStatusBarPart): string => `${part.count.toLocaleString('en-GB')} ${part.label}`;

/** One slim bar and, below it, every part with its dot, number and word. */
export function StatusBar({ label, parts }: { label: string; parts: IStatusBarPart[] }): JSX.Element {
    const shown = parts.filter((part) => part.count > 0);
    const total = shown.reduce((sum, part) => sum + part.count, 0);
    const words = shown.map(wordsOf).join(', ');

    return (
        <div>
            <Progress.Root h={8} role="img" aria-label={total === 0 ? `${label}: none` : `${label}: ${words}`}>
                {shown.map((part) => (
                    <Progress.Section
                        key={part.key}
                        value={Math.max(1.5, (part.count / total) * 100)}
                        color={part.color}
                    />
                ))}
            </Progress.Root>
            {shown.length > 0 ? (
                <ul className={classes.words}>
                    {shown.map((part) => (
                        <li key={part.key}>
                            <Group gap={6} wrap="nowrap">
                                <span
                                    aria-hidden="true"
                                    className={classes.dot}
                                    style={{ backgroundColor: `var(--mantine-color-${part.color}-filled)` }}
                                />
                                <Text size="xs" className={part.isBad ? classes.bad : undefined}>
                                    {wordsOf(part)}
                                </Text>
                            </Group>
                        </li>
                    ))}
                </ul>
            ) : null}
        </div>
    );
}
