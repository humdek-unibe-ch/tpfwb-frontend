/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useMenuAddress } from './useShownArea';
import slimScroll from '../theme/SlimScroll.module.css';
import classes from './AdminFrame.module.css';

/**
 * The part of a menu that scrolls. It keeps the open entry in sight: what the search opened can stand far down, and
 * remembered branches or a list that is still loading push it further. Once the person points, scrolls or types in
 * the menu it stays where they leave it, until another screen opens.
 */
export function MenuScroll({ form = 'column', children }: { form?: 'column' | 'flyout'; children: ReactNode }) {
    const { address } = useMenuAddress();
    const contentRef = useRef<HTMLDivElement>(null);
    const isTouched = useRef(false);
    const touch = () => {
        isTouched.current = true;
    };

    useEffect(() => {
        const content = contentRef.current;
        if (!content) return undefined;
        isTouched.current = false;
        const showOpenEntry = () => {
            if (!isTouched.current) content.querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest' });
        };
        showOpenEntry();
        const observer = new ResizeObserver(showOpenEntry);
        observer.observe(content);
        return () => observer.disconnect();
    }, [address]);

    return (
        <div className={`${slimScroll.slim} ${form === 'column' ? classes.scroll : classes.flyoutScroll}`} onWheel={touch} onPointerDown={touch} onKeyDown={touch}>
            <div ref={contentRef}>{children}</div>
        </div>
    );
}
