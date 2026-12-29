/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Asks before typed text is lost (D420). A screen with unsaved text sets the guard; whoever takes the person to another
 * screen in code (the admin search) goes through {@link leaveTo}. Links are caught by the screen itself.
 */
type TGuard = (go: () => void) => void;

let guard: TGuard | null = null;

/** Sets the guard and returns what takes it away again. */
export function setLeaveGuard(next: TGuard): () => void {
    guard = next;
    return () => {
        if (guard === next) guard = null;
    };
}

/** Goes at once, or after the person answered that the text may go. */
export function leaveTo(go: () => void): void {
    if (guard) guard(go);
    else go();
}
