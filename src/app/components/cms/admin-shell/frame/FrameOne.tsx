/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { AppShell } from '@mantine/core';
import { AreaAccordion } from './AreaAccordion';
import { Brand } from './Brand';
import { CollapseButton } from './CollapseButton';
import { IconBar } from './FrameRail';
import { MENU_LABEL, type IFrameProps } from './frame.types';
import { MenuBars } from './MenuBars';
import { MenuFoot } from './MenuFoot';
import { MenuScroll } from './MenuScroll';
import classes from './AdminFrame.module.css';

const nothing = () => undefined;

/** Layout `one`: one menu at the left whose areas fold in place; collapsed it is the icon bar in the light look. */
export function FrameOne(frame: IFrameProps) {
    const { areas, isBusy, ariaBusy, shownAreaId, search, collapsed, onToggle, shadeBranch } = frame;
    return (
        <AppShell.Navbar className={classes.navbar} visibleFrom="sm" aria-label={MENU_LABEL} aria-busy={ariaBusy}>
            {collapsed ? (
                <IconBar frame={frame} isDark={false} hasColumn={false} />
            ) : (
                <div className={classes.column}>
                    <Brand />
                    <div className={classes.columnSearch}>{search}</div>
                    <div className={classes.columnFirst}>
                        <CollapseButton form="row" collapsed={false} onToggle={onToggle} />
                    </div>
                    <MenuScroll>
                        {isBusy ? (
                            <MenuBars form="rows" />
                        ) : (
                            <AreaAccordion areas={areas} shownAreaId={shownAreaId} shadeBranch={shadeBranch} onOpen={nothing} />
                        )}
                    </MenuScroll>
                    <MenuFoot isPersonOpen={frame.isPersonOpen} onPersonOpenChange={frame.onPersonOpenChange} />
                </div>
            )}
        </AppShell.Navbar>
    );
}
