/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { AccountMenu } from '../../account/AccountMenu';
import { DebugMenu } from '../../../shared/common/debug/DebugMenu';
import { PreviewModeToggle } from '../../../shared/common/PreviewModeToggle';
import type { TFootItemForm } from './FootItem';
import classes from './AdminFrame.module.css';

/** Debug (only while debug is on) and preview mode, in this order in every layout (FN19, FN20). */
export function FootItems({ form }: { form: TFootItemForm }) {
    return (
        <>
            <DebugMenu variant="item" form={form} />
            <PreviewModeToggle form={form} />
        </>
    );
}

interface IMenuFootProps {
    isPersonOpen?: boolean;
    onPersonOpenChange?: (isOpen: boolean) => void;
}

/** The foot of a menu with names: Debug, preview mode, the person. */
export function MenuFoot({ isPersonOpen, onPersonOpenChange }: IMenuFootProps) {
    return (
        <>
            <div className={classes.footItems}>
                <FootItems form="row" />
            </div>
            <div className={classes.foot}>
                <AccountMenu withName position="top-start" isOpen={isPersonOpen} onOpenChange={onPersonOpenChange} />
            </div>
        </>
    );
}
