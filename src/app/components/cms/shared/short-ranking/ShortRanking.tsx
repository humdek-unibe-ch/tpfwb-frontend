/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { JSX } from 'react';
import { Anchor, Box, Progress, Tooltip } from '@mantine/core';
import Link from 'next/link';
import { SmallTable, type ISmallTableColumn, type ISmallTableRow } from '../small-table';
import classes from './ShortRanking.module.css';

export interface IRankingEntry {
    key: string;
    name: string;
    href?: string;
    detail?: string;
    values: number[];
}

export interface IShortRankingProps {
    title: string;
    nameLabel: string;
    detailLabel?: string;
    /** Column names of `values`; the bar follows the first one. */
    valueLabels: [string, ...string[]];
    entries: IRankingEntry[];
    emptyText: string;
}

const numberText = (value: number) => value.toLocaleString('en-GB');

function EntryName({ entry }: { entry: IRankingEntry }) {
    const name = entry.href ? (
        <Anchor className={classes.name} component={Link} href={entry.href} underline="always">
            {entry.name}
        </Anchor>
    ) : (
        <span className={classes.name}>{entry.name}</span>
    );
    return <Tooltip label={entry.name}>{name}</Tooltip>;
}

const BAR_COLOUR = 'var(--mantine-color-dimmed)';

function shareOf(value: number, largest: number): number {
    if (largest <= 0) return 0;
    return (value / largest) * 100;
}

/** A short ranking of at most a few rows: a small table on a computer, two lines per entry on a phone. */
export function ShortRanking({
    title,
    nameLabel,
    detailLabel,
    valueLabels,
    entries,
    emptyText,
}: IShortRankingProps): JSX.Element {
    const largest = entries.reduce((max, entry) => Math.max(max, entry.values[0] ?? 0), 0);

    const columns: ISmallTableColumn[] = [
        { key: 'name', label: nameLabel },
        ...(detailLabel ? [{ key: 'detail', label: detailLabel }] : []),
        ...valueLabels.map((label, index) => ({ key: `value-${index}`, label, isNumber: true })),
        { key: 'share', label: 'Share' },
    ];

    const rows: ISmallTableRow[] = entries.map((entry) => ({
        key: entry.key,
        cells: {
            name: <EntryName entry={entry} />,
            ...(detailLabel
                ? {
                      detail: (
                          <span className={classes.name} title={entry.detail}>
                              {entry.detail ?? ''}
                          </span>
                      ),
                  }
                : {}),
            ...Object.fromEntries(valueLabels.map((_, index) => [`value-${index}`, numberText(entry.values[index] ?? 0)])),
            share: (
                <Progress
                    className={classes.share}
                    value={shareOf(entry.values[0] ?? 0, largest)}
                    size="sm"
                    color={BAR_COLOUR}
                    aria-hidden
                />
            ),
        },
    }));

    return (
        <div>
            <h3 className={classes.title}>{title}</h3>
            {entries.length === 0 ? (
                <p className={classes.empty}>{emptyText}</p>
            ) : (
                <>
                    <Box visibleFrom="sm" className={classes.table}>
                        <SmallTable label={title} columns={columns} rows={rows} />
                    </Box>
                    <Box hiddenFrom="sm">
                        <ul className={classes.list}>
                            {entries.map((entry) => {
                                const first = entry.values[0] ?? 0;
                                const oneValueNoDetail = !detailLabel && valueLabels.length === 1;
                                return (
                                    <li key={entry.key} className={classes.item}>
                                        {oneValueNoDetail ? (
                                            <div className={classes.row}>
                                                <div className={classes.left}>
                                                    <EntryName entry={entry} />
                                                </div>
                                                <div className={classes.right}>
                                                    {numberText(first)} {valueLabels[0].toLowerCase()}
                                                </div>
                                            </div>
                                        ) : (
                                            <div className={classes.row}>
                                                <div className={classes.left}>
                                                    <EntryName entry={entry} />
                                                    {entry.detail ? <div className={classes.quiet}>{entry.detail}</div> : null}
                                                </div>
                                                <div className={classes.right}>
                                                    <div>
                                                        {numberText(first)} {valueLabels[0].toLowerCase()}
                                                    </div>
                                                    {valueLabels.slice(1).map((label, index) => (
                                                        <div key={label} className={classes.quiet}>
                                                            {numberText(entry.values[index + 1] ?? 0)} {label.toLowerCase()}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                        <Progress
                                            className={classes.bar}
                                            value={shareOf(first, largest)}
                                            size="sm"
                                            color={BAR_COLOUR}
                                            aria-hidden
                                        />
                                    </li>
                                );
                            })}
                        </ul>
                    </Box>
                </>
            )}
        </div>
    );
}
