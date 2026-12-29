/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { Tooltip } from '@mantine/core';
import { IconDeviceMobile, IconUsers, IconWorld } from '@tabler/icons-react';
import type { IPageFacts } from './editor.types';
import classes from './SectionTree.module.css';

/** Where the page runs, in words. */
export function platformWords(platforms: IPageFacts['platforms']): string {
    if (platforms.length === 2) return 'Website and app';
    return platforms[0] === 'app' ? 'App only' : 'Website only';
}

/** Who sees the page, in one or two words. */
export function seenByWords({ isOpen, seenBy }: Pick<IPageFacts, 'isOpen' | 'seenBy'>): string {
    if (isOpen) return 'Everyone';
    if (seenBy.length === 0) return 'Nobody yet';
    return seenBy.length === 1 ? seenBy[0] : `${seenBy.length} groups`;
}

function seenByTip({ isOpen, seenBy }: IPageFacts): string {
    if (isOpen) return 'Open to everybody, also without an account';
    return seenBy.length > 0 ? `Seen by: ${seenBy.join(', ')}` : 'No group sees this page yet';
}

/** The address of the page, who sees it and where it runs: at the right of its row, quiet. */
export function PageFacts({ facts }: { facts: IPageFacts }) {
    const { address, isOpen, seenBy, platforms } = facts;
    const isUnseen = !isOpen && seenBy.length === 0;
    return (
        <span className={classes.facts}>
            <Fact tip={`Address: ${address}`} className={classes.address}>{address}</Fact>
            <Fact
                tip={seenByTip(facts)}
                isWarning={isUnseen}
            >
                <IconUsers size={14} aria-hidden="true" />
                {seenByWords(facts)}
            </Fact>
            <Fact tip={platformWords(platforms)}>
                {platforms.includes('web') && <IconWorld size={14} aria-hidden="true" />}
                {platforms.includes('app') && <IconDeviceMobile size={14} aria-hidden="true" />}
            </Fact>
        </span>
    );
}

function Fact({ tip, className, isWarning, children }: {
    tip: string;
    className?: string;
    isWarning?: boolean;
    children: ReactNode;
}) {
    return (
        <Tooltip label={tip}>
            <span className={`${classes.fact} ${className ?? ''}`} data-warning={isWarning || undefined}>{children}</span>
        </Tooltip>
    );
}
