/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect } from 'vitest';
import { LEVEL_INDENT, levelFromPointer } from '../section-drop';

describe('levelFromPointer', () => {
    it('climbs one level per indent step the pointer moves left, within the allowed range', () => {
        const rowLeft = 100;
        expect(levelFromPointer(rowLeft + 3 * LEVEL_INDENT + 40, rowLeft, 3, 0)).toBe(3);
        expect(levelFromPointer(rowLeft + LEVEL_INDENT + 2, rowLeft, 3, 0)).toBe(1);
        expect(levelFromPointer(rowLeft + 2, rowLeft, 3, 0)).toBe(0);
        expect(levelFromPointer(rowLeft + 2, rowLeft, 3, 2)).toBe(2);
    });
});
