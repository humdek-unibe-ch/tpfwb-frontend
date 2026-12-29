/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { KeyboardEvent } from 'react';
import { Button, Menu, Text, TextInput, Tooltip } from '@mantine/core';
import {
    IconChevronDown, IconChevronUp, IconDots, IconFold, IconFoldDown, IconListCheck, IconPlus, IconRefresh, IconSearch,
    IconTrash, IconX,
} from '@tabler/icons-react';
import { IconAction } from './IconAction';
import classes from './TreeBar.module.css';

interface ITreeBarProps {
    count: number;
    query: string;
    onQuery: (text: string) => void;
    /** `index` counts from 1, `{ index: 0, total: 0 }` = nothing found; null = nothing typed. */
    match: { index: number; total: number } | null;
    onStep: (by: 1 | -1) => void;
    isAllFolded: boolean;
    onFoldAll: () => void;
    onUnfoldAll: () => void;
    canEdit: boolean;
    onAdd: () => void;
    onRefresh: () => void;
    isRefreshing: boolean;
    isPhone: boolean;
    onStartTicking: () => void;
    ticking: {
        count: number;
        isAll: boolean;
        onAll: () => void;
        onNone: () => void;
        onRemove: () => void;
        onLeave: () => void;
    } | null;
}

/** The line above the tree: search, fold, add; while ticking, what one can do with the ticked sections. */
export function TreeBar({ ticking, ...props }: ITreeBarProps) {
    return (
        <div className={classes.frame}>
            {ticking ? <TickingBar {...ticking} /> : <SearchBar {...props} />}
        </div>
    );
}

function TickingBar({ count, isAll, onAll, onNone, onRemove, onLeave }: NonNullable<ITreeBarProps['ticking']>) {
    return (
        <div className={classes.bar} role="region" aria-label="Bulk actions">
            <IconAction label="Stop selecting" onClick={onLeave}><IconX size={16} /></IconAction>
            <Text size="sm" fw={600} className={classes.ticked} aria-live="polite">{`${count} selected`}</Text>
            <Button variant="subtle" color="gray" onClick={isAll ? onNone : onAll}>
                {isAll ? 'Select none' : 'Select all'}
            </Button>
            <Button
                variant="default"
                className={classes.remove}
                leftSection={<IconTrash size={16} />}
                disabled={count === 0}
                onClick={onRemove}
            >
                Remove
            </Button>
        </div>
    );
}

function SearchBar({
    count, query, onQuery, match, onStep, isAllFolded, onFoldAll, onUnfoldAll, canEdit, onAdd, onRefresh, isRefreshing, isPhone,
    onStartTicking,
}: Omit<ITreeBarProps, 'ticking'>) {
    const handleKey = (event: KeyboardEvent) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            onStep(event.shiftKey ? -1 : 1);
        } else if (event.key === 'Escape' && query !== '') {
            // Taken: the settings or the preview must not close with it.
            event.preventDefault();
            onQuery('');
        }
    };
    const isNothingFound = !match || match.total === 0;

    return (
        <div className={classes.bar} data-searching={match !== null || undefined} data-phone={isPhone || undefined}>
            <Tooltip label="Manage page structure, sections, and their relationships.">
                <span className={classes.title}>Sections <span className={classes.count}>{count}</span></span>
            </Tooltip>
            <Tooltip label="Search the sections of this page by name, style or ID" openDelay={400} disabled={query !== ''}>
            <TextInput
                type="search"
                className={classes.search}
                classNames={{ input: classes.searchInput }}
                aria-label="Search sections"
                placeholder="Name, style or #ID"
                value={query}
                onChange={(event) => onQuery(event.currentTarget.value)}
                onKeyDown={handleKey}
                leftSection={<IconSearch size={16} />}
                rightSectionPointerEvents="all"
                rightSectionWidth={match ? 'calc(3 * var(--admin-icon-button) + 4rem)' : undefined}
                rightSection={match && (
                    <span className={classes.steps}>
                        <Text size="xs" c="dimmed" className={classes.found} role="status">
                            {`${match.index} of ${match.total}`}
                        </Text>
                        <IconAction label="Previous match" disabled={isNothingFound} onClick={() => onStep(-1)}>
                            <IconChevronUp size={16} />
                        </IconAction>
                        <IconAction label="Next match" disabled={isNothingFound} onClick={() => onStep(1)}>
                            <IconChevronDown size={16} />
                        </IconAction>
                        <IconAction label="Clear search" onClick={() => onQuery('')}><IconX size={16} /></IconAction>
                    </span>
                )}
            />
            </Tooltip>
            <span className={classes.tools}>
                <IconAction
                    label={isAllFolded ? 'Expand all' : 'Collapse all'}
                    onClick={isAllFolded ? onUnfoldAll : onFoldAll}
                >
                    {isAllFolded ? <IconFoldDown size={16} /> : <IconFold size={16} />}
                </IconAction>
                {canEdit && (
                    <Tooltip label="Add">
                        <Button variant="default" aria-label="Add" onClick={onAdd}>
                            <IconPlus size={16} />
                            <span className={classes.addWord}>Add</span>
                        </Button>
                    </Tooltip>
                )}
                <Menu position="bottom-end">
                    <Menu.Target>
                        <IconAction label="More for the sections" loading={isRefreshing}><IconDots size={16} /></IconAction>
                    </Menu.Target>
                    <Menu.Dropdown>
                        <Menu.Item leftSection={<IconRefresh size={16} />} onClick={onRefresh}>Refresh</Menu.Item>
                        {canEdit && (
                            <Menu.Item leftSection={<IconListCheck size={16} />} onClick={onStartTicking}>
                                Select sections
                            </Menu.Item>
                        )}
                    </Menu.Dropdown>
                </Menu>
            </span>
        </div>
    );
}
