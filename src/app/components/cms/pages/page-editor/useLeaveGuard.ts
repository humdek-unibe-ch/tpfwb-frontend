/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useEffect, useEffectEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { setLeaveGuard } from '../../../../../utils/leave-guard';

/** The part of the browser's Navigation API used here; browsers without it do not ask on Back. */
interface INavigateEvent extends Event {
    navigationType: string;
    cancelable: boolean;
    destination: { key: string };
}
interface INavigation extends EventTarget {
    traverseTo: (key: string) => unknown;
}

function browserNavigation(): INavigation | null {
    return (window as unknown as { navigation?: INavigation }).navigation ?? null;
}

/** A link that leaves this screen in the same tab, or null. */
function leavingLink(event: MouseEvent): string | null {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return null;
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
    if (!link || (link.target !== '' && link.target !== '_self') || link.hasAttribute('download')) return null;
    // The rows of the tree ask themselves, and the page in the preview goes nowhere.
    if (link.closest('[data-section-row], [data-editor-preview]')) return null;
    if (link.origin !== window.location.origin) return null;
    const { pathname, search, hash } = link;
    if (pathname === window.location.pathname && search === window.location.search && hash !== '') return null;
    return `${pathname}${search}${hash}`;
}

/**
 * Asks before typed text is lost (D420): `leave(go)` goes at once, or waits for the answer in `waiting`. While something
 * is unsaved the links of the menu, the admin search, Back and closing the tab ask too.
 */
export function useLeaveGuard(isUnsaved: boolean) {
    const router = useRouter();
    // A function in state would be called by React, so it is wrapped.
    const [waiting, setWaiting] = useState<{ go: () => void } | null>(null);

    const leave = (go: () => void) => {
        if (isUnsaved) setWaiting({ go });
        else go();
    };

    const askFor = useEffectEvent((go: () => void) => setWaiting({ go }));
    const goTo = useEffectEvent((href: string) => router.push(href));

    useEffect(() => {
        if (!isUnsaved) return undefined;
        const handleClick = (event: MouseEvent) => {
            const href = leavingLink(event);
            if (href === null) return;
            event.preventDefault();
            event.stopPropagation();
            askFor(() => goTo(href));
        };
        const handleUnload = (event: BeforeUnloadEvent) => event.preventDefault();
        const navigation = browserNavigation();
        const handleBack = (event: Event) => {
            const { navigationType, cancelable, destination } = event as INavigateEvent;
            if (navigationType !== 'traverse' || !cancelable) return;
            event.preventDefault();
            askFor(() => navigation?.traverseTo(destination.key));
        };
        const removeGuard = setLeaveGuard((go) => askFor(go));
        document.addEventListener('click', handleClick, true);
        window.addEventListener('beforeunload', handleUnload);
        navigation?.addEventListener('navigate', handleBack);
        return () => {
            removeGuard();
            document.removeEventListener('click', handleClick, true);
            window.removeEventListener('beforeunload', handleUnload);
            navigation?.removeEventListener('navigate', handleBack);
        };
    }, [isUnsaved]);

    return { leave, waiting, stay: () => setWaiting(null) };
}
