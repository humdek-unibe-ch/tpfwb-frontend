/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { Skeleton } from '@mantine/core';
import classes from './AdminFrame.module.css';

const WIDTHS = ['70%', '55%', '80%', '60%', '75%', '50%'];

/** Grey bars in place of the menu until rights and pages are there. */
export function MenuBars({ form }: { form: 'rows' | 'icons' }) {
    return (
        <div className={classes.bars} data-testid="menu-bars">
            {WIDTHS.map((width) => (
                <Skeleton key={width} height={form === 'rows' ? 18 : 32} width={form === 'rows' ? width : 32} />
            ))}
        </div>
    );
}
