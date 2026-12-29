/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useEffect, useState } from 'react';
import { setItemsOpen, useIsItemOpen, type IOpenItem } from './openItems';

/**
 * What is open in a list. `place` is what leads to the open entry (`currentId`): it is open from the first draw on
 * and is remembered as open; the person may still fold it by hand until they open something else.
 */
export function useFolding(currentId: string | undefined, place: IOpenItem[]) {
    const isRemembered = useIsItemOpen();
    const [folded, setFolded] = useState<{ currentId: string | undefined; ids: string[] }>({ currentId, ids: [] });
    const foldedHere = folded.currentId === currentId ? folded.ids : [];
    const placeKey = place.map((item) => item.id).join(' ');

    useEffect(() => {
        setItemsOpen(place, true);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `place` is new on every draw; its key says when it changed
    }, [currentId, placeKey]);

    const isOpen = (item: IOpenItem): boolean =>
        !foldedHere.includes(item.id) && (isRemembered(item) || place.some((above) => above.id === item.id));

    const toggle = (item: IOpenItem): void => {
        const open = isOpen(item);
        setFolded({ currentId, ids: open ? [...foldedHere, item.id] : foldedHere.filter((id) => id !== item.id) });
        setItemsOpen([item], !open);
    };

    return { isOpen, toggle };
}
