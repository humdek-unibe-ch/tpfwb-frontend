/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/** The indent of one nesting level in the section tree. */
export const LEVEL_INDENT = 16;

/**
 * The level a drop below a row lands on, from how far the pointer is from the
 * row's left edge: one indent step per level, so moving left climbs out of
 * the blocks the row ends, never above `lowest` and never below the row's own level.
 */
export function levelFromPointer(pointerX: number, rowLeft: number, level: number, lowest: number): number {
    return Math.max(lowest, Math.min(level, Math.floor((pointerX - rowLeft) / LEVEL_INDENT)));
}
