/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState, type ReactNode } from 'react';
import { AppShell, Burger, Drawer } from '@mantine/core';
import { BRAND_NAME } from '../../../../../config/brand.config';
import type { IAdminMenuArea, TAdminMenuAreaId } from './adminMenu.types';
import { AreaAccordion } from './AreaAccordion';
import { BrandMark } from './Brand';
import { MENU_LABEL } from './frame.types';
import { DRAWER_WIDTH } from './frameSizes';
import { MenuBars } from './MenuBars';
import { MenuFoot } from './MenuFoot';
import { useMenuAddress } from './useShownArea';
import { MenuScroll } from './MenuScroll';
import classes from './AdminFrame.module.css';

interface IFramePhoneProps {
    areas: IAdminMenuArea[];
    isBusy: boolean;
    ariaBusy: boolean;
    shownAreaId: TAdminMenuAreaId;
    shadeBranch: boolean;
    search: ReactNode;
}

/** On a phone every layout is the same: a bar with the burger, and a drawer that holds the whole menu. */
export function FramePhone({ areas, isBusy, ariaBusy, shownAreaId, shadeBranch, search }: IFramePhoneProps) {
    const { address } = useMenuAddress();
    // The drawer belongs to the address it was opened on, so following a link closes it.
    const [openedOn, setOpenedOn] = useState<string | null>(null);
    const isOpen = openedOn === address;
    const close = () => setOpenedOn(null);
    return (
        <>
            <AppShell.Header className={classes.phoneBar} hiddenFrom="sm">
                <Burger
                    size="sm"
                    opened={isOpen}
                    aria-label={isOpen ? 'Close navigation' : 'Open navigation'}
                    aria-expanded={isOpen}
                    onClick={() => setOpenedOn(isOpen ? null : address)}
                />
                <BrandMark />
                <span className={classes.product}>{BRAND_NAME}</span>
            </AppShell.Header>
            <Drawer
                opened={isOpen}
                onClose={close}
                hiddenFrom="sm"
                title={BRAND_NAME}
                size={DRAWER_WIDTH}
                closeButtonProps={{ 'aria-label': 'Close navigation' }}
                classNames={{ content: classes.drawerContent, header: classes.drawer, title: classes.product, body: classes.drawerBody }}
            >
                <nav className={classes.drawerMenu} aria-label={MENU_LABEL} aria-busy={ariaBusy}>
                    <div className={classes.columnFirst}>{search}</div>
                    <MenuScroll>
                        {isBusy ? (
                            <MenuBars form="rows" />
                        ) : (
                            <AreaAccordion areas={areas} shownAreaId={shownAreaId} shadeBranch={shadeBranch} onOpen={close} />
                        )}
                    </MenuScroll>
                    <MenuFoot />
                </nav>
            </Drawer>
        </>
    );
}
