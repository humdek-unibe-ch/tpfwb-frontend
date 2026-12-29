/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { cloneElement, useState, type MouseEvent, type ReactElement } from 'react';
import { Popover } from '@mantine/core';
import { useTimeout } from '@mantine/hooks';
import type { IAdminMenuArea } from './adminMenu.types';
import { AreaActions } from './AreaActions';
import { EntryTree } from './EntryTree';
import { MenuScroll } from './MenuScroll';

interface IAreaFlyoutProps {
    area: IAdminMenuArea;
    position: 'right-start' | 'bottom-start';
    shadeBranch: boolean;
    /** The button of the area. */
    children: ReactElement<{
        onMouseEnter?: () => void;
        onMouseLeave?: () => void;
        onClick?: (event: MouseEvent) => void;
    }>;
}

/**
 * The entries of an area beside (or under) its button while the menu is collapsed. Pointing opens the list for a
 * moment; a click, a finger or Enter keeps it open until the next one, with the focus in it.
 */
export function AreaFlyout({ area, position, shadeBranch, children }: IAreaFlyoutProps) {
    const [state, setState] = useState<'closed' | 'hover' | 'pinned'>('closed');
    const openSoon = useTimeout(() => setState((current) => (current === 'closed' ? 'hover' : current)), 60);
    const closeSoon = useTimeout(() => setState((current) => (current === 'hover' ? 'closed' : current)), 180);
    const enter = () => {
        closeSoon.clear();
        openSoon.start();
    };
    const leave = () => {
        openSoon.clear();
        closeSoon.start();
    };
    const close = () => setState('closed');

    return (
        <Popover
            opened={state !== 'closed'}
            onChange={(opened) => !opened && close()}
            position={position}
            width={area.id === 'pages' ? 320 : 260}
            shadow="md"
            trapFocus={state === 'pinned'}
            returnFocus={state === 'pinned'}
        >
            <Popover.Target>
                {cloneElement(children, {
                    onMouseEnter: enter,
                    onMouseLeave: leave,
                    onClick: () => {
                        // A click that comes before the pointer's delay is over decides alone.
                        openSoon.clear();
                        setState((current) => (current === 'pinned' ? 'closed' : 'pinned'));
                    },
                })}
            </Popover.Target>
            <Popover.Dropdown p={0} aria-label={area.label} onMouseEnter={enter} onMouseLeave={leave}>
                <AreaActions area={area} form="words" onStart={close} />
                <MenuScroll form="flyout">
                    <EntryTree area={area} shadeBranch={shadeBranch} onOpen={close} />
                </MenuScroll>
            </Popover.Dropdown>
        </Popover>
    );
}
