/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { JSX } from 'react';
import { ActionIcon, Tooltip } from '@mantine/core';
import { IconHelpCircle } from '@tabler/icons-react';
import classes from './KeyFigures.module.css';

export interface IKeyFigure {
    value: number;
    label: string;
    hint?: string;
}

/** Groups of numbers in one line; a thin line stands between two groups. */
export function KeyFigures({ groups }: { groups: { name?: string; figures: IKeyFigure[] }[] }): JSX.Element {
    return (
        <div className={classes.root}>
            <div className={classes.groups}>
                {groups.map((group, groupIndex) => (
                    <div key={group.name ?? groupIndex} className={classes.group}>
                        {group.name ? <span className={classes.name}>{group.name}</span> : null}
                        {group.figures.map((figure, index) => (
                            <span key={`${figure.label}-${index}`} className={classes.figure}>
                                <span className={classes.value}>{figure.value.toLocaleString('en-GB')}</span>
                                <span className={classes.label}>{figure.label}</span>
                                {figure.hint ? (
                                    <span className={classes.hintPlace}>
                                        <Tooltip
                                            label={figure.hint}
                                            multiline
                                            maw={280}
                                            events={{ hover: true, focus: true, touch: true }}
                                        >
                                            <ActionIcon
                                                className={classes.hint}
                                                variant="subtle"
                                                color="gray"
                                                aria-label={figure.hint}
                                            >
                                                <IconHelpCircle size={14} />
                                            </ActionIcon>
                                        </Tooltip>
                                    </span>
                                ) : null}
                                {index < group.figures.length - 1 ? <span className={classes.comma}>,</span> : null}
                            </span>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}
