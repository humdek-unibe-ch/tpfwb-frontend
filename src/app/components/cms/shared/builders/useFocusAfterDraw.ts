/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useEffect, useState, type RefObject } from 'react';

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), [contenteditable="true"]';
/** A text field with variables takes the focus only when its editor is ready, some frames after it was drawn. */
const MAX_FRAMES = 30;
/** Free room above and below what gets the focus. */
const ROOM = 24;

/** Scrolls only the body of the panel: `scrollIntoView` would also move the page behind it. */
function showInBody(element: Element): void {
  let body = element.parentElement;
  while (body && !(body.scrollHeight > body.clientHeight && getComputedStyle(body).overflowY === 'auto')) body = body.parentElement;
  if (!body) return;
  const frame = body.getBoundingClientRect();
  const place = element.getBoundingClientRect();
  if (place.top < frame.top + ROOM) body.scrollTop -= frame.top + ROOM - place.top;
  else if (place.bottom > frame.bottom - ROOM) body.scrollTop += place.bottom - frame.bottom + ROOM;
}

/** The field with a mistake, else the first one that takes the focus. */
function targetIn(place: Element): HTMLElement | null {
  if (place.matches(FOCUSABLE)) return place as HTMLElement;
  return place.querySelector<HTMLElement>('[aria-invalid="true"]') ?? place.querySelector<HTMLElement>(FOCUSABLE);
}

/**
 * Gives the focus to something that is only drawn with the next picture. The function takes the selector of the place;
 * with `opens` its list or calendar opens too.
 */
export function useFocusAfterDraw(rootRef: RefObject<HTMLElement | null>): (selector: string, opens?: boolean) => void {
  const [wanted, setWanted] = useState<{ selector: string; opens: boolean } | null>(null);

  useEffect(() => {
    if (!wanted) return undefined;
    let frame = 0;
    const tryIt = (left: number) => {
      const place = rootRef.current?.querySelector(wanted.selector);
      const target = place ? targetIn(place) : null;
      target?.focus({ preventScroll: true });
      if (target && document.activeElement === target) {
        showInBody(target);
        if (wanted.opens) target.click();
      } else if (left > 0) {
        frame = requestAnimationFrame(() => tryIt(left - 1));
      }
    };
    tryIt(MAX_FRAMES);
    return () => cancelAnimationFrame(frame);
  }, [wanted, rootRef]);

  return (selector, opens = false) => setWanted({ selector, opens });
}
