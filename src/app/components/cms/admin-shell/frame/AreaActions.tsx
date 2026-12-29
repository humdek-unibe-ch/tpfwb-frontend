/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import Link from 'next/link';
import { ActionIcon, Button, Tooltip } from '@mantine/core';
import type { IAdminMenuArea } from './adminMenu.types';
import classes from './AdminFrame.module.css';

interface IAreaActionsProps {
    area: IAdminMenuArea;
    /** `words`: buttons above the entries. `icons`: beside the name of the area, in the one-menu layout. */
    form: 'words' | 'icons';
    /** Something was started: a list that lies over the screen closes. */
    onStart?: () => void;
}

/** What one can start from an area. An action the person has no right to is not in the area at all. */
export function AreaActions({ area, form, onStart }: IAreaActionsProps) {
    if (area.actions.length === 0) return null;
    if (form === 'icons') {
        return area.actions.map(({ id, label, icon: ActionGlyph, onClick, href }) => {
            const glyph = <ActionGlyph size={16} stroke={1.6} />;
            const start = () => {
                onStart?.();
                onClick?.();
            };
            return (
                <Tooltip key={id} label={label}>
                    {href ? (
                        <ActionIcon component={Link} href={href} prefetch={false} aria-label={label} onClick={start}>{glyph}</ActionIcon>
                    ) : (
                        <ActionIcon aria-label={label} onClick={start}>{glyph}</ActionIcon>
                    )}
                </Tooltip>
            );
        });
    }
    return (
        <div className={classes.wordButtons}>
            {area.actions.map(({ id, label, shortLabel, icon: ActionGlyph, onClick, href }) => {
                const shared = {
                    size: 'compact-sm',
                    variant: 'default',
                    leftSection: <ActionGlyph size={14} stroke={1.8} aria-hidden />,
                    'aria-label': label,
                    onClick: () => {
                        onStart?.();
                        onClick?.();
                    },
                } as const;
                return href ? (
                    <Button key={id} component={Link} href={href} prefetch={false} {...shared}>{shortLabel}</Button>
                ) : (
                    <Button key={id} {...shared}>{shortLabel}</Button>
                );
            })}
        </div>
    );
}
