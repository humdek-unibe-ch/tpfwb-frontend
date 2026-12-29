/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Anchor, Text } from '@mantine/core';
import { IconExternalLink, IconGripHorizontal, IconX } from '@tabler/icons-react';
import { IconAction } from './IconAction';
import { useEscape } from './useEscape';
import classes from './FloatingPreview.module.css';

interface IFloatingPreviewProps {
    mode: 'Draft' | 'Published';
    isPhone: boolean;
    /** The section to scroll to and to frame (`#section-<id>`); null = none. */
    followId: number | null;
    /** The whole preview, in a new tab; left out for a person who may not open it. */
    fullHref?: string;
    onClose: () => void;
    children: ReactNode;
}

interface IPlace {
    left: number;
    top: number;
}

const WIDTH = 460;
const HEIGHT = 560;
const MARGIN = 24;
const FRAME = 'data-preview-frame';

/** The nearest place at which a panel of this size lies inside the window. */
function insideWindow({ left, top }: IPlace, width: number, height: number): IPlace {
    return {
        left: Math.max(0, Math.min(left, window.innerWidth - width)),
        top: Math.max(0, Math.min(top, window.innerHeight - height)),
    };
}

/** What scrolls the section: the page inside the panel has a scroller of its own below its header. */
function scrollerOf(target: HTMLElement, body: HTMLElement): HTMLElement {
    for (let element = target.parentElement; element && element !== body; element = element.parentElement) {
        const { overflowY } = getComputedStyle(element);
        if ((overflowY === 'auto' || overflowY === 'scroll') && element.scrollHeight > element.clientHeight) return element;
    }
    return body;
}

/** Bottom right. It is opened with a click, so there is a window; the server draws it at the top left. */
function firstPlace(): IPlace {
    if (typeof window === 'undefined') return { left: 0, top: 0 };
    const { innerWidth, innerHeight } = window;
    return insideWindow({ left: innerWidth - WIDTH - MARGIN, top: innerHeight - HEIGHT - MARGIN }, WIDTH, HEIGHT);
}

/** The page as a visitor sees it, in a panel that floats over the editor: moved by its head, resized at its corner. */
export function FloatingPreview({ mode, isPhone, followId, fullHref, onClose, children }: IFloatingPreviewProps) {
    const panelRef = useRef<HTMLDivElement>(null);
    const bodyRef = useRef<HTMLDivElement>(null);
    const dragRef = useRef<{ x: number; y: number; from: IPlace } | null>(null);
    const [place, setPlace] = useState(firstPlace);

    useEscape(onClose, '[aria-modal="true"], [role="menu"], [role="listbox"]');

    const moveTo = (next: IPlace) => {
        const panel = panelRef.current;
        if (panel) setPlace(insideWindow(next, panel.offsetWidth, panel.offsetHeight));
    };

    useEffect(() => {
        const stayInside = () => {
            const panel = panelRef.current;
            if (panel) setPlace((now) => insideWindow(now, panel.offsetWidth, panel.offsetHeight));
        };
        window.addEventListener('resize', stayInside);
        return () => window.removeEventListener('resize', stayInside);
    }, []);

    // The page inside may be drawn later or again, so the section is looked up on every change of it. It is scrolled
    // to once; `scrollIntoView` would scroll the editor behind the panel too.
    useEffect(() => {
        const body = bodyRef.current;
        if (!body || followId === null) return undefined;
        let isReached = false;
        const follow = () => {
            const target = body.querySelector<HTMLElement>(`#section-${followId}`);
            if (!target) return;
            target.setAttribute(FRAME, '');
            if (isReached) return;
            isReached = true;
            const scroller = scrollerOf(target, body);
            const distance = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
            scroller.scrollTop += distance - Math.max(16, (scroller.clientHeight - target.offsetHeight) / 2);
        };
        follow();
        const observer = new MutationObserver(follow);
        observer.observe(body, { childList: true, subtree: true });
        return () => {
            observer.disconnect();
            body.querySelector(`[${FRAME}]`)?.removeAttribute(FRAME);
        };
    }, [followId]);

    const startDrag = (event: PointerEvent<HTMLDivElement>) => {
        if (isPhone || (event.target as Element).closest('button, a')) return;
        dragRef.current = { x: event.clientX, y: event.clientY, from: place };
        event.currentTarget.setPointerCapture(event.pointerId);
    };
    const drag = (event: PointerEvent<HTMLDivElement>) => {
        const start = dragRef.current;
        if (start) moveTo({ left: start.from.left + event.clientX - start.x, top: start.from.top + event.clientY - start.y });
    };
    const endDrag = () => {
        dragRef.current = null;
    };

    // Width and height stay the same words in every render, so React leaves alone what the person dragged at the corner.
    const style = isPhone ? undefined : {
        ...place,
        width: WIDTH,
        height: HEIGHT,
        maxWidth: `calc(100vw - ${place.left}px)`,
        maxHeight: `calc(100dvh - ${place.top}px)`,
    };

    return (
        <div
            ref={panelRef}
            className={classes.panel}
            style={style}
            role="dialog"
            aria-label="Preview"
            data-phone={isPhone || undefined}
            data-editor-preview
        >
            <div
                className={classes.head}
                onPointerDown={startDrag}
                onPointerMove={drag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
            >
                {!isPhone && <IconGripHorizontal size={16} className={classes.grip} aria-hidden="true" />}
                <Text span size="sm" fw={600}>Preview</Text>
                <Text span size="xs" c="dimmed" className={classes.mode}>{mode}</Text>
                {fullHref && (
                    <Anchor href={fullHref} target="_blank" rel="noopener noreferrer" size="xs" className={classes.full}>
                        <IconExternalLink size={14} aria-hidden="true" />
                        Full
                    </Anchor>
                )}
                <IconAction label="Close preview" onClick={onClose}><IconX size={16} /></IconAction>
            </div>
            <div ref={bodyRef} className={classes.body}>{children}</div>
        </div>
    );
}
