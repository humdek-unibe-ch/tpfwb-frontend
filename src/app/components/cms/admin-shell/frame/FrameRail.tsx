/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { AppShell } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { BRAND_NAME } from '../../../../../config/brand.config';
import { AccountMenu } from '../../account/AccountMenu';
import { AreaActions } from './AreaActions';
import { AreaItem } from './AreaItem';
import { BrandMark } from './Brand';
import { CollapseButton } from './CollapseButton';
import { EntryTree } from './EntryTree';
import { FootItem } from './FootItem';
import { MENU_LABEL, type IFrameProps } from './frame.types';
import { MenuBars } from './MenuBars';
import { FootItems } from './MenuFoot';
import { MenuScroll } from './MenuScroll';
import classes from './AdminFrame.module.css';

const nothing = () => undefined;

/** The bar of icons with their names. It is also what stays of the one menu when that is collapsed, in the light look. */
export function IconBar({ frame, isDark, hasColumn }: { frame: IFrameProps; isDark: boolean; hasColumn: boolean }) {
    const { areas, isBusy, shownAreaId, onShowArea, onSearch, collapsed, onToggle, shadeBranch } = frame;
    return (
        <div className={classes.bar} data-dark={isDark || undefined} data-with-column={hasColumn || undefined}>
            <div className={classes.barLogo}>
                <BrandMark onDark={isDark} alt={hasColumn ? '' : BRAND_NAME} />
            </div>
            <div className={classes.barFirst}>
                <CollapseButton form="rail" collapsed={collapsed} onToggle={onToggle} />
            </div>
            <div className={classes.barScroll}>
                {isBusy ? (
                    <MenuBars form="icons" />
                ) : (
                    <ul className={classes.list}>
                        {areas.map((area) => (
                            <li key={area.id}>
                                <AreaItem
                                    area={area}
                                    form="rail"
                                    isShown={area.id === shownAreaId}
                                    collapsed={collapsed}
                                    shadeBranch={shadeBranch}
                                    onShowArea={onShowArea}
                                />
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            {/* At the foot, so the areas keep their place when the menu folds. */}
            <div className={classes.barFoot}>
                {collapsed && <FootItem form="rail" icon={IconSearch} label="Search" tooltip="Search (Ctrl+K)" onClick={onSearch} />}
                <FootItems form="rail" />
            </div>
            <div className={classes.foot}>
                <AccountMenu position="right-end" isOpen={frame.isPersonOpen} onOpenChange={frame.onPersonOpenChange} />
            </div>
        </div>
    );
}

/** Layout `rail` (the start): the dark icon bar, and beside it the entries of one area. */
export function FrameRail(frame: IFrameProps) {
    const { areas, ariaBusy, shownAreaId, search, collapsed, shadeBranch } = frame;
    const shownArea = areas.find((area) => area.id === shownAreaId);
    // The column holds the search too, so it also stands beside an area without entries (Dashboard).
    const hasColumn = !collapsed;
    return (
        <AppShell.Navbar className={classes.navbar} visibleFrom="sm" aria-label={MENU_LABEL} aria-busy={ariaBusy}>
            <IconBar frame={frame} isDark hasColumn={hasColumn} />
            {hasColumn && (
                <div className={classes.column}>
                    <div className={classes.columnHead}>
                        <span className={classes.product}>{BRAND_NAME}</span>
                    </div>
                    <div className={classes.columnSearch}>{search}</div>
                    {shownArea && <AreaActions area={shownArea} form="words" />}
                    <MenuScroll>
                        {shownArea ? (
                            <EntryTree key={shownArea.id} area={shownArea} shadeBranch={shadeBranch} onOpen={nothing} />
                        ) : (
                            frame.hasColumn && <MenuBars form="rows" />
                        )}
                    </MenuScroll>
                </div>
            )}
        </AppShell.Navbar>
    );
}
