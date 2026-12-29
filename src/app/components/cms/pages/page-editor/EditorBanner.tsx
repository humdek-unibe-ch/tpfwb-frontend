/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Button, Tooltip } from '@mantine/core';
import { IconEye, IconLock } from '@tabler/icons-react';
import classes from './EditorBanner.module.css';

interface IEditorBannerProps {
    kind: 'reader' | 'locked';
    words: string;
    /** The whole story, for whoever points at the words. */
    tip: string;
    action?: { word: string; onClick: () => void; isWorking: boolean };
}

/** The line under the bar of the tree that says why nothing can be changed here. */
export function EditorBanner({ kind, words, tip, action }: IEditorBannerProps) {
    const isLocked = kind === 'locked';
    return (
        <div className={classes.banner} data-kind={kind} role="status" data-testid={isLocked ? 'page-lock-banner' : 'page-reader-banner'}>
            {isLocked ? <IconLock size={16} aria-hidden="true" /> : <IconEye size={16} aria-hidden="true" />}
            <Tooltip label={tip} multiline maw={360} events={{ hover: true, focus: true, touch: true }}>
                <span className={classes.words} tabIndex={0}>{words}</span>
            </Tooltip>
            {action && (
                <Button variant="default" size="compact-sm" loading={action.isWorking} onClick={action.onClick}>
                    {action.word}
                </Button>
            )}
        </div>
    );
}
