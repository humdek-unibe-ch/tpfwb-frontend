/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState, useSyncExternalStore } from 'react';
import { AppShell, Popover, UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { DEBUG_CONFIG } from '../../../../../config/debug.config';
import { AccountMenu } from '../../account/AccountMenu';
import type { IAdminMenuArea } from './adminMenu.types';
import { AreaAccordion } from './AreaAccordion';
import { AreaActions } from './AreaActions';
import { AreaItem } from './AreaItem';
import { Brand } from './Brand';
import { CollapseButton } from './CollapseButton';
import { EntryTree } from './EntryTree';
import { MENU_LABEL, type IFrameProps } from './frame.types';
import { areasBehindMore } from './frameSizes';
import { HolderRow } from './HolderRow';
import { MenuBars } from './MenuBars';
import { FootItems } from './MenuFoot';
import { chooseArea } from './useShownArea';
import { MenuScroll } from './MenuScroll';
import classes from './AdminFrame.module.css';

/** The server cannot know the width; it draws for a common desktop. */
const SERVER_WIDTH = 1440;

function onResize(listener: () => void): () => void {
    window.addEventListener('resize', listener);
    return () => window.removeEventListener('resize', listener);
}

const nothing = () => undefined;

/** The areas that find no room in the top bar. */
function MoreAreas({ areas, frame }: { areas: IAdminMenuArea[]; frame: IFrameProps }) {
    const [isOpen, setIsOpen] = useState(false);
    const { shownAreaId, collapsed, shadeBranch, onShowArea } = frame;
    const shownArea = areas.find((area) => area.id === shownAreaId);
    const close = () => setIsOpen(false);
    return (
        <Popover opened={isOpen} onChange={setIsOpen} position="bottom-start" shadow="md" width={300} trapFocus returnFocus>
            <Popover.Target>
                <UnstyledButton
                    className={classes.topArea}
                    data-open={shownArea ? true : undefined}
                    aria-label={shownArea ? `${shownArea.label}, more areas` : 'More areas'}
                    onClick={() => setIsOpen(!isOpen)}
                >
                    {shownArea?.label ?? 'More'}
                    <IconChevronDown size={14} stroke={1.8} aria-hidden />
                </UnstyledButton>
            </Popover.Target>
            <Popover.Dropdown p={0} aria-label="More areas">
                <MenuScroll form="flyout">
                    {collapsed ? (
                        <AreaAccordion areas={areas} shownAreaId={shownAreaId} shadeBranch={shadeBranch} onOpen={close} />
                    ) : (
                        areas.map((area) => (
                            <HolderRow
                                key={area.id}
                                size="area"
                                icon={area.icon}
                                label={area.label}
                                isCurrent={area.id === shownAreaId}
                                href={area.href ?? undefined}
                                onClick={() => {
                                    if (area.href === null) onShowArea(area.id);
                                    else chooseArea(area.href, area.id);
                                    close();
                                }}
                            />
                        ))
                    )}
                </MenuScroll>
            </Popover.Dropdown>
        </Popover>
    );
}

/** Layout `two`: the areas in the top bar, the entries of one area at the left. */
export function FrameTwo(frame: IFrameProps) {
    const { areas, ariaBusy, shownAreaId, hasColumn, onShowArea, search, collapsed, onToggle, shadeBranch } = frame;
    const windowWidth = useSyncExternalStore(onResize, () => window.innerWidth, () => SERVER_WIDTH);
    const behind = areasBehindMore(areas.map((area) => area.id), shownAreaId, windowWidth, DEBUG_CONFIG.enabled);
    const shownArea = areas.find((area) => area.id === shownAreaId);
    return (
        <>
            <AppShell.Header className={classes.topBar} visibleFrom="sm">
                <Brand />
                <nav className={classes.topAreas} aria-label={MENU_LABEL} aria-busy={ariaBusy}>
                    {areas
                        .filter((area) => !behind.includes(area.id))
                        .map((area) => (
                            <AreaItem
                                key={area.id}
                                area={area}
                                form="bar"
                                isShown={area.id === shownAreaId}
                                collapsed={collapsed}
                                shadeBranch={shadeBranch}
                                onShowArea={onShowArea}
                            />
                        ))}
                    {behind.length > 0 && <MoreAreas areas={areas.filter((area) => behind.includes(area.id))} frame={frame} />}
                </nav>
                <div className={classes.topSearch}>{search}</div>
                <div className={classes.topFoot}>
                    <FootItems form="bar" />
                </div>
                <div className={classes.topPerson}>
                    <AccountMenu position="bottom-end" isOpen={frame.isPersonOpen} onOpenChange={frame.onPersonOpenChange} />
                </div>
            </AppShell.Header>
            {hasColumn && !collapsed && (
                <AppShell.Navbar className={classes.navbar} visibleFrom="sm" aria-label={`${shownArea?.label ?? 'Area'} entries`}>
                    <div className={classes.column}>
                        <div className={classes.columnHead}>
                            <CollapseButton form="row" collapsed={false} onToggle={onToggle} />
                        </div>
                        {shownArea && <AreaActions area={shownArea} form="words" />}
                        <MenuScroll>
                            {shownArea ? (
                                <EntryTree key={shownArea.id} area={shownArea} shadeBranch={shadeBranch} onOpen={nothing} />
                            ) : (
                                <MenuBars form="rows" />
                            )}
                        </MenuScroll>
                    </div>
                </AppShell.Navbar>
            )}
            {hasColumn && collapsed && (
                <div className={classes.expandPlace}>
                    <CollapseButton form="title" collapsed onToggle={onToggle} />
                </div>
            )}
        </>
    );
}
